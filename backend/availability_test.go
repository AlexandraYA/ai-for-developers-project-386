package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"ai-for-developers-project-386/backend/api"
)

type dayAvailabilityJSON struct {
	Date      string `json:"date"`
	FreeCount int    `json:"freeCount"`
}

func getAvailability(t *testing.T, mux http.Handler, eventTypeID string) (*http.Response, []byte) {
	t.Helper()

	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/event-types/" + eventTypeID + "/availability")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return resp, body
}

func fetchAvailability(t *testing.T, mux http.Handler, eventTypeID string) []dayAvailabilityJSON {
	t.Helper()

	resp, body := getAvailability(t, mux, eventTypeID)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d, body = %s", resp.StatusCode, http.StatusOK, body)
	}
	var got []dayAvailabilityJSON
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	return got
}

func TestAvailabilityReturnsFourteenDaysFromToday(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, testNow)

	got := fetchAvailability(t, mux, consultationID.String())

	if len(got) != 14 {
		t.Fatalf("days = %d, want 14", len(got))
	}
	if got[0].Date != "2026-12-17" || got[13].Date != "2026-12-30" {
		t.Fatalf("window = %s..%s, want 2026-12-17..2026-12-30", got[0].Date, got[13].Date)
	}
	for _, day := range got {
		if day.FreeCount != 9 {
			t.Fatalf("%s: freeCount = %d, want 9", day.Date, day.FreeCount)
		}
	}
}

func TestAvailabilityWindowUsesTimezonePlus3(t *testing.T) {
	utcNow := time.Date(2026, 12, 16, 21, 30, 0, 0, time.UTC)
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, utcNow)

	got := fetchAvailability(t, mux, consultationID.String())

	if got[0].Date != "2026-12-17" {
		t.Fatalf("first day = %s, want 2026-12-17 (+03:00 already past midnight)", got[0].Date)
	}
}

func TestAvailabilityCountsBookedAndOverlappingSlots(t *testing.T) {
	bookings := []booking{
		{start: at(18, 10, 0), end: at(18, 11, 0)},
		{start: at(18, 13, 30), end: at(18, 14, 0)},
	}
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, bookings, testNow)

	got := fetchAvailability(t, mux, consultationID.String())

	if got[1].Date != "2026-12-18" || got[1].FreeCount != 7 {
		t.Fatalf("18 Dec = %+v, want freeCount 7 (10:00 booked, 13:00 overlaps 13:30)", got[1])
	}
	if got[0].FreeCount != 9 || got[2].FreeCount != 9 {
		t.Fatalf("neighbouring days should keep 9 free: %+v", got[:3])
	}
}

func TestAvailabilityExcludesPastSlotsToday(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 30, 0, 0, testZone)
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, now)

	got := fetchAvailability(t, mux, consultationID.String())

	if got[0].FreeCount != 7 {
		t.Fatalf("today freeCount = %d, want 7 (9:00 and 10:00 are past)", got[0].FreeCount)
	}
}

func TestAvailabilityForUnknownTypeIsBadRequest(t *testing.T) {
	mux := newMuxWithSchedule(nil, nil, testNow)

	resp, _ := getAvailability(t, mux, consultationID.String())

	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
	}
}
