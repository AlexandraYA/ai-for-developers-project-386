package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"ai-for-developers-project-386/backend/api"
	"github.com/google/uuid"
)

var testZone = time.FixedZone("+03:00", 3*60*60)

var (
	consultationID = uuid.MustParse("3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60")
	longID         = uuid.MustParse("7a9b0c1d-2e3f-4a5b-8c6d-7e8f9a0b1c2d")
	stepID         = uuid.MustParse("0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f")
)

var testNow = time.Date(2026, 12, 17, 8, 0, 0, 0, testZone)

type slotJSON struct {
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
	Disabled  bool   `json:"disabled"`
}

type daySlotsJSON struct {
	FreeCount int        `json:"freeCount"`
	Slots     []slotJSON `json:"slots"`
}

func at(day, hour, minute int) time.Time {
	return time.Date(2026, 12, day, hour, minute, 0, 0, testZone)
}

func eventType(id uuid.UUID, duration api.EventTypeDuration) api.EventType {
	return api.EventType{Id: id, Title: "Тип", Duration: duration}
}

func newMuxWithSchedule(eventTypes []api.EventType, bookings []booking, now time.Time) http.Handler {
	return api.Handler(api.NewStrictHandler(&server{
		tokens:     map[string]struct{}{},
		eventTypes: eventTypes,
		bookings:   bookings,
		now:        func() time.Time { return now },
	}, nil))
}

func getSlots(t *testing.T, mux http.Handler, eventTypeID uuid.UUID, date string) (*http.Response, []byte) {
	t.Helper()

	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/event-types/" + eventTypeID.String() + "/slots?date=" + date)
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

func fetchDaySlots(t *testing.T, mux http.Handler, eventTypeID uuid.UUID, date string) daySlotsJSON {
	t.Helper()

	resp, body := getSlots(t, mux, eventTypeID, date)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d, body = %s", resp.StatusCode, http.StatusOK, body)
	}
	var got daySlotsJSON
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	return got
}

func TestEventTypeSlotsForUnknownTypeIsBadRequest(t *testing.T) {
	mux := newMuxWithSchedule(nil, nil, testNow)

	resp, _ := getSlots(t, mux, consultationID, "2026-12-18")

	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
	}
}

func TestEventTypeSlotsRejectsDatesOutsideWindowOrMalformed(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, testNow)

	cases := map[string]string{
		"yesterday":        "2026-12-16",
		"after 14 days":    "2026-12-31",
		"not iso":          "17.12.2026",
		"single digit day": "2026-12-7",
		"missing date":     "",
	}
	for name, date := range cases {
		t.Run(name, func(t *testing.T) {
			resp, _ := getSlots(t, mux, consultationID, date)
			if resp.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
			}
		})
	}
}

func TestEventTypeSlotsAcceptsTodayAndLastDayOfWindow(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, testNow)

	for _, date := range []string{"2026-12-17", "2026-12-30"} {
		resp, _ := getSlots(t, mux, consultationID, date)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("%s: status = %d, want %d", date, resp.StatusCode, http.StatusOK)
		}
	}
}

func TestEventTypeSlotsStartAt9AndStepByDuration(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(stepID, api.EventTypeDurationN45)}, nil, testNow)

	got := fetchDaySlots(t, mux, stepID, "2026-12-18")

	if len(got.Slots) != 12 {
		t.Fatalf("slots = %d, want 12", len(got.Slots))
	}
	if first := got.Slots[0]; first.StartTime != "2026-12-18T09:00:00+03:00" || first.EndTime != "2026-12-18T09:45:00+03:00" {
		t.Fatalf("first slot = %+v", first)
	}
	if second := got.Slots[1]; second.StartTime != "2026-12-18T09:45:00+03:00" {
		t.Fatalf("second slot = %+v", second)
	}
}

func TestEventTypeSlotsLastSlotEndsNoLaterThan18(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(longID, api.EventTypeDurationN120)}, nil, testNow)

	got := fetchDaySlots(t, mux, longID, "2026-12-18")

	if len(got.Slots) != 4 {
		t.Fatalf("slots = %d, want 4", len(got.Slots))
	}
	last := got.Slots[len(got.Slots)-1]
	if last.StartTime != "2026-12-18T15:00:00+03:00" || last.EndTime != "2026-12-18T17:00:00+03:00" {
		t.Fatalf("last slot = %+v", last)
	}
}

func TestEventTypeSlotsCountFreeSlots(t *testing.T) {
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, testNow)

	got := fetchDaySlots(t, mux, consultationID, "2026-12-18")

	if got.FreeCount != 9 {
		t.Fatalf("freeCount = %d, want 9", got.FreeCount)
	}
}

func TestEventTypeSlotsUseTimezonePlus3ForToday(t *testing.T) {
	utcNow := time.Date(2026, 12, 16, 21, 30, 0, 0, time.UTC)
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, utcNow)

	if resp, _ := getSlots(t, mux, consultationID, "2026-12-16"); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("16 Dec: status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
	}
	if got := fetchDaySlots(t, mux, consultationID, "2026-12-17"); got.Slots[0].StartTime != "2026-12-17T09:00:00+03:00" {
		t.Fatalf("first slot = %+v", got.Slots[0])
	}
}

func TestPastSlotsOnTodayAreDisabledAndNotCounted(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 30, 0, 0, testZone)
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, now)

	got := fetchDaySlots(t, mux, consultationID, "2026-12-17")

	if !got.Slots[0].Disabled || !got.Slots[1].Disabled {
		t.Fatalf("slots 9:00 and 10:00 should be disabled: %+v", got.Slots[:2])
	}
	if got.Slots[2].Disabled {
		t.Fatalf("slot 11:00 should be free: %+v", got.Slots[2])
	}
	if got.FreeCount != 7 {
		t.Fatalf("freeCount = %d, want 7", got.FreeCount)
	}
}

func TestBookedSlotIsDisabledAndNotCounted(t *testing.T) {
	bookings := []booking{{start: at(18, 10, 0), end: at(18, 11, 0)}}
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, bookings, testNow)

	got := fetchDaySlots(t, mux, consultationID, "2026-12-18")

	if !got.Slots[1].Disabled || got.Slots[1].StartTime != "2026-12-18T10:00:00+03:00" {
		t.Fatalf("slot 10:00 should be disabled: %+v", got.Slots[1])
	}
	if got.FreeCount != 8 {
		t.Fatalf("freeCount = %d, want 8", got.FreeCount)
	}
}

func TestSlotOverlappingBookingOfOtherTypeIsDisabled(t *testing.T) {
	bookings := []booking{{start: at(18, 10, 30), end: at(18, 11, 0)}}
	mux := newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, bookings, testNow)

	got := fetchDaySlots(t, mux, consultationID, "2026-12-18")

	if !got.Slots[1].Disabled {
		t.Fatalf("slot 10:00-11:00 overlaps 10:30-11:00 and should be disabled: %+v", got.Slots[1])
	}
	if got.Slots[0].Disabled || got.Slots[2].Disabled {
		t.Fatalf("neighbouring slots should be free: %+v", got.Slots)
	}
	if got.FreeCount != 8 {
		t.Fatalf("freeCount = %d, want 8", got.FreeCount)
	}
}
