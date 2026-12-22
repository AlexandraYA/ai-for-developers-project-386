package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"ai-for-developers-project-386/backend/api"
)

func TestConcurrentBookingsOfOneSlotAcceptOnlyOne(t *testing.T) {
	const requests = 20
	const slot = "2026-12-18T10:00:00+03:00"
	const takenMessage = "Выберите другой слот, этот уже занят"

	srv := httptest.NewServer(apiHandler(&server{
		tokens:     map[string]struct{}{"owner-token": {}},
		eventTypes: []api.EventType{eventType(consultationID, api.EventTypeDurationN60)},
		now:        func() time.Time { return testNow },
	}))
	t.Cleanup(srv.Close)

	raw, err := json.Marshal(bookingBody(consultationID.String(), slot))
	if err != nil {
		t.Fatal(err)
	}

	var ready, done sync.WaitGroup
	release := make(chan struct{})
	statuses := make([]int, requests)
	bodies := make([]string, requests)
	for i := range requests {
		ready.Add(1)
		done.Add(1)
		go func() {
			defer done.Done()
			ready.Done()
			<-release
			resp, err := http.Post(srv.URL+"/api/bookings", "application/json", bytes.NewReader(raw))
			if err != nil {
				t.Error(err)
				return
			}
			defer func() { _ = resp.Body.Close() }()
			body, _ := io.ReadAll(resp.Body)
			statuses[i] = resp.StatusCode
			bodies[i] = string(body)
		}()
	}
	ready.Wait()
	close(release)
	done.Wait()

	created, conflicts := 0, 0
	for i, status := range statuses {
		switch status {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			conflicts++
			var body struct {
				Message string `json:"message"`
			}
			if err := json.Unmarshal([]byte(bodies[i]), &body); err != nil {
				t.Fatal(err)
			}
			if body.Message != takenMessage {
				t.Fatalf("409 message = %q, want %q", body.Message, takenMessage)
			}
		default:
			t.Fatalf("request %d status = %d, want %d or %d", i, status, http.StatusCreated, http.StatusConflict)
		}
	}
	if created != 1 || conflicts != requests-1 {
		t.Fatalf("created = %d, conflicts = %d; want 1 and %d", created, conflicts, requests-1)
	}

	resp := getBookingsWithToken(t, srv.URL+"/api/bookings", "owner-token")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("list status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	var list []struct {
		StartTime string `json:"startTime"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].StartTime != slot {
		t.Fatalf("list = %+v, want one booking at %s", list, slot)
	}
}
