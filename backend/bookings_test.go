package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ai-for-developers-project-386/backend/api"
)

func bookingBody(eventTypeID string, startTime string) map[string]any {
	return map[string]any{
		"eventTypeId": eventTypeID,
		"startTime":   startTime,
		"name":        "Анна",
		"email":       "anna@example.com",
	}
}

func bookingServer(t *testing.T, eventTypes []api.EventType, bookings []booking) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(newMuxWithSchedule(eventTypes, bookings, testNow))
	t.Cleanup(srv.Close)
	return srv
}

func TestCreateBookingWithoutTokenReturnsCreatedObject(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), "2026-12-18T10:00:00+03:00"), "")

	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}
	var created struct {
		ID          string `json:"id"`
		Name        string `json:"name"`
		Email       string `json:"email"`
		EventTypeID string `json:"eventTypeId"`
		StartTime   string `json:"startTime"`
		Duration    int    `json:"duration"`
		CreatedAt   string `json:"createdAt"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&created); err != nil {
		t.Fatal(err)
	}
	if created.ID == "" || created.Name != "Анна" || created.Email != "anna@example.com" {
		t.Fatalf("created = %+v", created)
	}
	if created.EventTypeID != consultationID.String() || created.StartTime != "2026-12-18T10:00:00+03:00" {
		t.Fatalf("created = %+v", created)
	}
	if created.Duration != 60 || created.CreatedAt != "2026-12-17T08:00:00+03:00" {
		t.Fatalf("created = %+v, want duration 60 and createdAt at the moment of booking", created)
	}
}

func TestCreateBookingRejectsInvalidGuestFields(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	cases := map[string]map[string]any{
		"empty name":       {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00+03:00", "name": "  ", "email": "anna@example.com"},
		"name too long":    {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00+03:00", "name": strings.Repeat("я", 251), "email": "anna@example.com"},
		"email no at":      {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00+03:00", "name": "Анна", "email": "anna.example.com"},
		"email no dot":     {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00+03:00", "name": "Анна", "email": "anna@example"},
		"email empty":      {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00+03:00", "name": "Анна", "email": ""},
		"start without tz": {"eventTypeId": consultationID.String(), "startTime": "2026-12-18T10:00:00", "name": "Анна", "email": "anna@example.com"},
	}
	for name, body := range cases {
		t.Run(name, func(t *testing.T) {
			resp := postJSON(t, srv.URL+"/api/bookings", body, "")
			if resp.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
			}
		})
	}
}

func TestCreateBookingRejectsUnknownEventType(t *testing.T) {
	srv := bookingServer(t, nil, nil)

	resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), "2026-12-18T10:00:00+03:00"), "")

	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
	}
}

func TestCreateBookingRejectsTimeOutsideGridOrWindowOrPast(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	cases := map[string]string{
		"off grid minutes":    "2026-12-18T10:30:00+03:00",
		"before 9:00":         "2026-12-18T08:00:00+03:00",
		"ends after 18:00":    "2026-12-18T17:30:00+03:00",
		"past today":          "2026-12-17T07:00:00+03:00",
		"after 14 day window": "2026-12-31T10:00:00+03:00",
		"not an iso time":     "18.12.2026 10:00",
	}
	for name, startTime := range cases {
		t.Run(name, func(t *testing.T) {
			resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), startTime), "")
			if resp.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
			}
		})
	}
}

func TestCreateBookingRejectsStartTimeInOtherTimezone(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	cases := map[string]string{
		"utc":       "2026-12-18T06:00:00Z",
		"plus two":  "2026-12-18T10:00:00+02:00",
		"plus four": "2026-12-18T10:00:00+04:00",
	}
	for name, startTime := range cases {
		t.Run(name, func(t *testing.T) {
			resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), startTime), "")
			if resp.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
			}
			var body struct {
				Message string `json:"message"`
			}
			if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			if body.Message == "" {
				t.Fatal("400 response has no error description")
			}
		})
	}
}

func TestCreateBookingForTakenSlotIsConflict(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	if resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), "2026-12-18T10:00:00+03:00"), ""); resp.StatusCode != http.StatusCreated {
		t.Fatalf("first booking status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}

	resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(consultationID.String(), "2026-12-18T10:00:00+03:00"), "")

	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusConflict)
	}
	var body struct {
		Message string `json:"message"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body.Message != "Выберите другой слот, этот уже занят" {
		t.Fatalf("message = %q", body.Message)
	}
}

func TestCreateBookingOverlappingOtherTypeIsConflict(t *testing.T) {
	bookings := []booking{{start: at(18, 10, 30), end: at(18, 11, 0)}}
	srv := bookingServer(t, []api.EventType{eventType(longID, api.EventTypeDurationN60)}, bookings)

	resp := postJSON(t, srv.URL+"/api/bookings", bookingBody(longID.String(), "2026-12-18T10:00:00+03:00"), "")

	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusConflict)
	}
}

func TestCreateBookingDoesNotExposeBookingList(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	resp, err := http.Get(srv.URL + "/api/bookings")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, _ := io.ReadAll(resp.Body)

	if resp.StatusCode == http.StatusOK {
		t.Fatalf("GET /api/bookings returned 200 with body %s", body)
	}
}
