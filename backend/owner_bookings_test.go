package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"ai-for-developers-project-386/backend/api"
	"github.com/google/uuid"
)

func ownerBookingServer(t *testing.T, bookings []booking) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(apiHandler(&server{
		tokens:   map[string]struct{}{"owner-token": {}},
		bookings: bookings,
		now:      func() time.Time { return testNow },
	}))
	t.Cleanup(srv.Close)
	return srv
}

func getBookingsWithToken(t *testing.T, url string, token string) *http.Response {
	t.Helper()
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })
	return resp
}

func TestListBookingsWithoutTokenIsUnauthorized(t *testing.T) {
	srv := ownerBookingServer(t, nil)

	resp := getBookingsWithToken(t, srv.URL+"/api/bookings", "")

	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusUnauthorized)
	}
}

func TestListBookingsWithUnknownTokenIsUnauthorized(t *testing.T) {
	srv := ownerBookingServer(t, nil)

	resp := getBookingsWithToken(t, srv.URL+"/api/bookings", "unknown")

	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusUnauthorized)
	}
}

func TestListBookingsReturnsEmptyListWhenNoBookings(t *testing.T) {
	srv := ownerBookingServer(t, nil)

	resp := getBookingsWithToken(t, srv.URL+"/api/bookings", "owner-token")

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	var list []map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	if list == nil || len(list) != 0 {
		t.Fatalf("list = %#v, want empty array", list)
	}
}

func TestListBookingsReturnsOnlyUpcomingBookingsSortedByStartTime(t *testing.T) {
	testNowDate := at(18, 10, 30)
	past := booking{
		id:          uuid.MustParse("11111111-2222-4333-8444-555555555555"),
		eventTypeID: longID,
		name:        "Анна",
		email:       "anna@example.com",
		start:       at(16, 10, 0),
		end:         at(16, 11, 0),
		duration:    api.BookingDurationN60,
		createdAt:   at(15, 12, 30),
	}
	ongoing := booking{
		id:          uuid.MustParse("44444444-5555-4666-8777-888888888888"),
		eventTypeID: consultationID,
		name:        "Галина",
		email:       "galina@example.com",
		start:       at(18, 10, 0),
		end:         at(18, 11, 0),
		duration:    api.BookingDurationN60,
		createdAt:   at(17, 8, 0),
	}
	later := booking{
		id:          uuid.MustParse("22222222-3333-4444-8555-666666666666"),
		eventTypeID: consultationID,
		name:        "Борис",
		email:       "boris@example.com",
		start:       at(18, 11, 0),
		end:         at(18, 12, 0),
		duration:    api.BookingDurationN60,
		createdAt:   at(17, 9, 0),
	}
	earlier := booking{
		id:          uuid.MustParse("33333333-4444-4555-8666-777777777777"),
		eventTypeID: consultationID,
		name:        "Вера",
		email:       "vera@example.com",
		start:       at(18, 10, 0),
		end:         at(18, 11, 0),
		duration:    api.BookingDurationN60,
		createdAt:   at(17, 10, 0),
	}
	srv := httptest.NewServer(apiHandler(&server{
		tokens:   map[string]struct{}{"owner-token": {}},
		bookings: []booking{later, earlier, past, ongoing},
		now:      func() time.Time { return testNowDate },
	}))
	t.Cleanup(srv.Close)

	resp := getBookingsWithToken(t, srv.URL+"/api/bookings", "owner-token")

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	var list []struct {
		ID          string `json:"id"`
		Name        string `json:"name"`
		Email       string `json:"email"`
		EventTypeID string `json:"eventTypeId"`
		StartTime   string `json:"startTime"`
		Duration    int    `json:"duration"`
		CreatedAt   string `json:"createdAt"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	want := map[string]struct {
		name, email, eventTypeID, startTime, createdAt string
		duration                                       int
	}{
		ongoing.id.String(): {"Галина", "galina@example.com", consultationID.String(), "2026-12-18T10:00:00+03:00", "2026-12-17T08:00:00+03:00", 60},
		earlier.id.String(): {"Вера", "vera@example.com", consultationID.String(), "2026-12-18T10:00:00+03:00", "2026-12-17T10:00:00+03:00", 60},
		later.id.String():   {"Борис", "boris@example.com", consultationID.String(), "2026-12-18T11:00:00+03:00", "2026-12-17T09:00:00+03:00", 60},
	}
	if len(list) != len(want) {
		t.Fatalf("len = %d, want %d: %+v", len(list), len(want), list)
	}
	prevStart := ""
	for _, got := range list {
		w, ok := want[got.ID]
		if !ok {
			t.Fatalf("unexpected booking = %+v", got)
		}
		if got.Name != w.name || got.Email != w.email || got.EventTypeID != w.eventTypeID ||
			got.StartTime != w.startTime || got.Duration != w.duration || got.CreatedAt != w.createdAt {
			t.Fatalf("booking %s = %+v, want %+v", got.ID, got, w)
		}
		if got.StartTime < prevStart {
			t.Fatalf("not sorted by startTime: %s after %s", got.StartTime, prevStart)
		}
		prevStart = got.StartTime
	}
}
