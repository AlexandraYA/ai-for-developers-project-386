package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ai-for-developers-project-386/backend/api"
)

func assertJSONBadRequest(t *testing.T, resp *http.Response) {
	t.Helper()
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
	}
	if ct := resp.Header.Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", ct, "application/json")
	}
	var body struct {
		Message string `json:"message"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("400 body is not an error object: %v", err)
	}
	if body.Message == "" {
		t.Fatal("400 body has empty message")
	}
}

func TestMalformedJSONBodyIsJSONBadRequest(t *testing.T) {
	srv := httptest.NewServer(newMuxWithSchedule([]api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil, testNow))
	t.Cleanup(srv.Close)

	req, err := http.NewRequest(http.MethodPost, srv.URL+"/api/bookings", strings.NewReader("{not json"))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	assertJSONBadRequest(t, resp)
}

func TestInvalidEventTypeUUIDInBookingIsJSONBadRequest(t *testing.T) {
	srv := bookingServer(t, []api.EventType{eventType(consultationID, api.EventTypeDurationN60)}, nil)

	resp := postJSON(t, srv.URL+"/api/bookings", bookingBody("not-a-uuid", "2026-12-18T10:00:00+03:00"), "")

	assertJSONBadRequest(t, resp)
}

func TestInvalidEventTypeUUIDInSlotsPathIsJSONBadRequest(t *testing.T) {
	srv := httptest.NewServer(newMuxWithSchedule(nil, nil, testNow))
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/event-types/not-a-uuid/slots?date=2026-12-18")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	assertJSONBadRequest(t, resp)
}

func TestMissingDateIsJSONBadRequest(t *testing.T) {
	srv := httptest.NewServer(newMuxWithSchedule(nil, nil, testNow))
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/event-types/" + consultationID.String() + "/slots")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	assertJSONBadRequest(t, resp)
}
