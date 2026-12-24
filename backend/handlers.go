package main

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"ai-for-developers-project-386/backend/api"
)

const slotTakenMessage = "Выберите другой слот, этот уже занят"

var emailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

type server struct {
	owner ownerCredentials
	now   func() time.Time

	mu         sync.Mutex
	tokens     map[string]struct{}
	eventTypes []api.EventType
	bookings   []booking
}

func (s *server) GetHealth(_ context.Context, _ api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return api.GetHealth200JSONResponse{Status: api.Ok}, nil
}

func (s *server) Login(_ context.Context, req api.LoginRequestObject) (api.LoginResponseObject, error) {
	if req.Body == nil || !s.owner.matches(req.Body.Login, req.Body.Password) {
		return api.Login401JSONResponse{Message: "Неверный логин или пароль"}, nil
	}

	token, err := newToken()
	if err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.tokens[token] = struct{}{}
	return api.Login200JSONResponse{Token: token}, nil
}

func (s *server) ListEventTypes(_ context.Context, _ api.ListEventTypesRequestObject) (api.ListEventTypesResponseObject, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	list := make(api.ListEventTypes200JSONResponse, 0, len(s.eventTypes))
	return append(list, s.eventTypes...), nil
}

func (s *server) CreateEventType(_ context.Context, req api.CreateEventTypeRequestObject) (api.CreateEventTypeResponseObject, error) {
	if !s.authorized(req.Params.Authorization) {
		return api.CreateEventType401JSONResponse{Message: "Войдите как владелец"}, nil
	}
	if req.Body == nil {
		return api.CreateEventType400JSONResponse{Message: "Некорректное тело запроса"}, nil
	}

	input := *req.Body
	title := strings.TrimSpace(input.Title)
	if title == "" || utf8.RuneCountInString(title) > 250 {
		return api.CreateEventType400JSONResponse{Message: "Название обязательно, до 250 символов"}, nil
	}
	if input.Description != nil && utf8.RuneCountInString(*input.Description) > 500 {
		return api.CreateEventType400JSONResponse{Message: "Описание до 500 символов"}, nil
	}
	if !input.Duration.Valid() {
		return api.CreateEventType400JSONResponse{Message: "Длительность: 15, 30, 45, 60 или 120 минут"}, nil
	}

	created := api.EventType{
		Id:          uuid.New(),
		Title:       title,
		Duration:    api.EventTypeDuration(input.Duration),
		Description: input.Description,
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.eventTypes = append(s.eventTypes, created)
	return api.CreateEventType201JSONResponse(created), nil
}

func (s *server) ListEventTypeSlots(_ context.Context, req api.ListEventTypeSlotsRequestObject) (api.ListEventTypeSlotsResponseObject, error) {
	now := s.now().In(bookingZone)
	day, err := time.ParseInLocation(time.DateOnly, req.Params.Date, bookingZone)
	if err != nil || !inBookingWindow(day, now) {
		return api.ListEventTypeSlots400JSONResponse{Message: "Дата в формате ГГГГ-ММ-ДД, " + windowHint}, nil
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	eventType, ok := s.findEventType(req.Id)
	if !ok {
		return api.ListEventTypeSlots400JSONResponse{Message: "Тип события не найден"}, nil
	}

	slots, freeCount := buildSlots(day, int(eventType.Duration), now, s.bookings)
	return api.ListEventTypeSlots200JSONResponse{FreeCount: freeCount, Slots: slots}, nil
}

func (s *server) ListEventTypeAvailability(_ context.Context, req api.ListEventTypeAvailabilityRequestObject) (api.ListEventTypeAvailabilityResponseObject, error) {
	now := s.now().In(bookingZone)

	s.mu.Lock()
	defer s.mu.Unlock()
	eventType, ok := s.findEventType(req.Id)
	if !ok {
		return api.ListEventTypeAvailability400JSONResponse{Message: "Тип события не найден"}, nil
	}

	days := make(api.ListEventTypeAvailability200JSONResponse, 0, bookingDays)
	for i := range bookingDays {
		day := dayStart(now).AddDate(0, 0, i)
		_, freeCount := buildSlots(day, int(eventType.Duration), now, s.bookings)
		days = append(days, api.DayAvailability{Date: day.Format(time.DateOnly), FreeCount: freeCount})
	}
	return days, nil
}

func (s *server) CreateBooking(_ context.Context, req api.CreateBookingRequestObject) (api.CreateBookingResponseObject, error) {
	if req.Body == nil {
		return api.CreateBooking400JSONResponse{Message: "Некорректное тело запроса"}, nil
	}

	input := *req.Body
	name := strings.TrimSpace(input.Name)
	if name == "" || utf8.RuneCountInString(name) > 250 {
		return api.CreateBooking400JSONResponse{Message: "Имя обязательно, до 250 символов"}, nil
	}
	email := strings.TrimSpace(input.Email)
	if !emailPattern.MatchString(email) {
		return api.CreateBooking400JSONResponse{Message: "Email в формате name@example.com"}, nil
	}
	if _, offset := input.StartTime.Zone(); offset != bookingOffset {
		return api.CreateBooking400JSONResponse{Message: "Время начала укажите с часовым поясом +03:00"}, nil
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	eventType, ok := s.findEventType(input.EventTypeId)
	if !ok {
		return api.CreateBooking400JSONResponse{Message: "Тип события не найден"}, nil
	}

	now := s.now().In(bookingZone)
	start := input.StartTime.In(bookingZone)
	slotLength := int(eventType.Duration)
	if message := checkSlotTime(start, slotLength, now); message != "" {
		return api.CreateBooking400JSONResponse{Message: message}, nil
	}
	end := start.Add(time.Duration(slotLength) * time.Minute)
	if overlapsAny(start, end, s.bookings) {
		return api.CreateBooking409JSONResponse{Message: slotTakenMessage}, nil
	}

	created := booking{
		id:          uuid.New(),
		eventTypeID: eventType.Id,
		name:        name,
		email:       email,
		start:       start,
		end:         end,
		duration:    api.BookingDuration(eventType.Duration),
		createdAt:   now.Truncate(time.Second),
	}
	s.bookings = append(s.bookings, created)
	return api.CreateBooking201JSONResponse{
		Id:          created.id,
		Name:        created.name,
		Email:       created.email,
		EventTypeId: created.eventTypeID,
		StartTime:   created.start,
		Duration:    created.duration,
		CreatedAt:   created.createdAt,
	}, nil
}

func (s *server) ListBookings(_ context.Context, req api.ListBookingsRequestObject) (api.ListBookingsResponseObject, error) {
	if !s.authorized(req.Params.Authorization) {
		return api.ListBookings401JSONResponse{Message: "Войдите как владелец, чтобы увидеть брони"}, nil
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	list := make(api.ListBookings200JSONResponse, 0, len(s.bookings))
	for _, b := range s.bookings {
		if !b.end.After(now) {
			continue
		}
		list = append(list, api.Booking{
			Id:          b.id,
			Name:        b.name,
			Email:       b.email,
			EventTypeId: b.eventTypeID,
			StartTime:   b.start,
			Duration:    b.duration,
			CreatedAt:   b.createdAt,
		})
	}
	sort.SliceStable(list, func(i, j int) bool {
		return list[i].StartTime.Before(list[j].StartTime)
	})
	return list, nil
}

func (s *server) findEventType(id uuid.UUID) (api.EventType, bool) {
	for _, eventType := range s.eventTypes {
		if eventType.Id == id {
			return eventType, true
		}
	}
	return api.EventType{}, false
}

func writeBadRequest(w http.ResponseWriter, _ *http.Request, _ error) {
	writeAPIError(w, http.StatusBadRequest, "Некорректный запрос")
}

func writeServerError(w http.ResponseWriter, _ *http.Request, _ error) {
	writeAPIError(w, http.StatusInternalServerError, "Внутренняя ошибка сервера")
}

func writeAPIError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(api.ApiError{Message: message})
}
