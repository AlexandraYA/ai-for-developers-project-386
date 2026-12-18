package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"ai-for-developers-project-386/backend/api"
)

type ownerCredentials struct {
	login    string
	password string
}

func ownerFromEnv() (ownerCredentials, error) {
	owner := ownerCredentials{
		login:    os.Getenv("OWNER_LOGIN"),
		password: os.Getenv("OWNER_PASSWORD"),
	}
	if owner.login == "" || owner.password == "" {
		return ownerCredentials{}, errors.New("OWNER_LOGIN и OWNER_PASSWORD должны быть заданы")
	}
	return owner, nil
}

func (o ownerCredentials) matches(login, password string) bool {
	loginOK := subtle.ConstantTimeCompare([]byte(login), []byte(o.login)) == 1
	passwordOK := subtle.ConstantTimeCompare([]byte(password), []byte(o.password)) == 1
	return loginOK && passwordOK
}

type booking struct {
	id          uuid.UUID
	eventTypeID uuid.UUID
	name        string
	email       string
	start       time.Time
	end         time.Time
	duration    api.BookingDuration
	createdAt   time.Time
}

const bookingOffset = 3 * 60 * 60

var bookingZone = time.FixedZone("UTC+3", bookingOffset)

const (
	bookingDays           = 14
	gridStartMinute       = 9 * 60
	gridEndMinute         = 18 * 60
	maxConcurrentRequests = 10
	slotTakenMessage      = "Выберите другой слот, этот уже занят"
)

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

	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return nil, err
	}
	token := hex.EncodeToString(raw)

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
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, bookingZone)
	if err != nil || day.Before(today) || day.After(today.AddDate(0, 0, bookingDays-1)) {
		return api.ListEventTypeSlots400JSONResponse{Message: "Дата в формате ГГГГ-ММ-ДД, от сегодня до 13 дней вперёд"}, nil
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
	step := int(eventType.Duration)
	if message := checkSlotTime(start, step, now); message != "" {
		return api.CreateBooking400JSONResponse{Message: message}, nil
	}
	end := start.Add(time.Duration(step) * time.Minute)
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
	list := make(api.ListBookings200JSONResponse, 0, len(s.bookings))
	for _, b := range s.bookings {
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

func checkSlotTime(start time.Time, step int, now time.Time) string {
	if start.Before(now) {
		return "Нельзя записаться на прошедшее время"
	}
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, bookingZone)
	day := time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, bookingZone)
	if day.Before(today) || day.After(today.AddDate(0, 0, bookingDays-1)) {
		return "Дата вне окна записи: от сегодня до 13 дней вперёд"
	}
	minute := start.Hour()*60 + start.Minute()
	onGrid := start.Second() == 0 && start.Nanosecond() == 0 &&
		minute >= gridStartMinute && (minute-gridStartMinute)%step == 0 && minute+step <= gridEndMinute
	if !onGrid {
		return "Время не совпадает с сеткой слотов типа события"
	}
	return ""
}

func (s *server) findEventType(id uuid.UUID) (api.EventType, bool) {
	for _, eventType := range s.eventTypes {
		if eventType.Id == id {
			return eventType, true
		}
	}
	return api.EventType{}, false
}

func buildSlots(day time.Time, step int, now time.Time, bookings []booking) ([]api.Slot, int32) {
	var slots []api.Slot
	var free int32
	for start := gridStartMinute; start+step <= gridEndMinute; start += step {
		from := day.Add(time.Duration(start) * time.Minute)
		to := from.Add(time.Duration(step) * time.Minute)
		disabled := from.Before(now) || overlapsAny(from, to, bookings)
		if !disabled {
			free++
		}
		slots = append(slots, api.Slot{StartTime: from, EndTime: to, Disabled: disabled})
	}
	return slots, free
}

func overlapsAny(from, to time.Time, bookings []booking) bool {
	for _, b := range bookings {
		if from.Before(b.end) && b.start.Before(to) {
			return true
		}
	}
	return false
}

func (s *server) authorized(header *string) bool {
	if header == nil {
		return false
	}
	token, ok := strings.CutPrefix(*header, "Bearer ")
	if !ok {
		return false
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	_, ok = s.tokens[token]
	return ok
}

func newMux(owner ownerCredentials) http.Handler {
	return limitConcurrency(apiHandler(&server{
		owner:  owner,
		now:    time.Now,
		tokens: map[string]struct{}{},
	}), maxConcurrentRequests)
}

func apiHandler(s *server) http.Handler {
	return api.HandlerWithOptions(api.NewStrictHandlerWithOptions(s, nil, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  writeBadRequest,
		ResponseErrorHandlerFunc: writeServerError,
	}), api.StdHTTPServerOptions{
		ErrorHandlerFunc: writeBadRequest,
	})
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

func limitConcurrency(next http.Handler, limit int) http.Handler {
	slots := make(chan struct{}, limit)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
			next.ServeHTTP(w, r)
		default:
			writeAPIError(w, http.StatusTooManyRequests, "Слишком много запросов, попробуйте позже")
		}
	})
}

func main() {
	owner, err := ownerFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", newMux(owner)))
}
