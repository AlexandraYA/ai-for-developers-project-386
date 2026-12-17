package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ai-for-developers-project-386/backend/api"
	"github.com/google/uuid"
)

type eventTypeJSON struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Duration    int    `json:"duration"`
	Description string `json:"description"`
}

func getEventTypes(t *testing.T, mux http.Handler) (*http.Response, string) {
	t.Helper()

	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/event-types")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return resp, string(body)
}

func TestListEventTypesWithoutTokenReturnsEmptyArray(t *testing.T) {
	resp, body := getEventTypes(t, newMux())

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	if ct := resp.Header.Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", ct, "application/json")
	}
	if got := strings.TrimSpace(body); got != "[]" {
		t.Fatalf("body = %q, want %q", got, "[]")
	}
}

func TestListEventTypesReturnsTitleAndDuration(t *testing.T) {
	seeded := []api.EventType{
		{
			Id:          uuid.MustParse("3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60"),
			Title:       "Консультация",
			Duration:    api.N30,
			Description: "Короткий звонок",
		},
		{
			Id:          uuid.MustParse("7a9b0c1d-2e3f-4a5b-8c6d-7e8f9a0b1c2d"),
			Title:       "Разбор проекта",
			Duration:    api.N120,
			Description: "",
		},
	}

	resp, body := getEventTypes(t, newMuxWith(seeded))

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusOK)
	}

	var got []eventTypeJSON
	if err := json.Unmarshal([]byte(body), &got); err != nil {
		t.Fatal(err)
	}

	want := []eventTypeJSON{
		{ID: "3f1c2a7e-8d4b-4c59-9a7e-1b2c3d4e5f60", Title: "Консультация", Duration: 30, Description: "Короткий звонок"},
		{ID: "7a9b0c1d-2e3f-4a5b-8c6d-7e8f9a0b1c2d", Title: "Разбор проекта", Duration: 120, Description: ""},
	}
	if len(got) != len(want) {
		t.Fatalf("got %d event types, want %d", len(got), len(want))
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("event type %d = %+v, want %+v", i, got[i], want[i])
		}
	}
}
