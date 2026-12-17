package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

var testOwner = ownerCredentials{login: "owner", password: "secret"}

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(newMux(testOwner))
	t.Cleanup(srv.Close)
	return srv
}

func postJSON(t *testing.T, url string, body any, token string) *http.Response {
	t.Helper()
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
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

func login(t *testing.T, srv *httptest.Server) string {
	t.Helper()
	resp := postJSON(t, srv.URL+"/api/auth/login", map[string]string{"login": testOwner.login, "password": testOwner.password}, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("login status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	var body struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body.Token == "" {
		t.Fatal("token is empty")
	}
	return body.Token
}

func validEventType() map[string]any {
	return map[string]any{"title": "Консультация", "duration": 30, "description": "Про Go"}
}

func TestOwnerFromEnvRequiresLoginAndPassword(t *testing.T) {
	t.Setenv("OWNER_LOGIN", "")
	t.Setenv("OWNER_PASSWORD", "secret")
	if _, err := ownerFromEnv(); err == nil {
		t.Fatal("expected error when OWNER_LOGIN is empty")
	}

	t.Setenv("OWNER_LOGIN", "owner")
	t.Setenv("OWNER_PASSWORD", "")
	if _, err := ownerFromEnv(); err == nil {
		t.Fatal("expected error when OWNER_PASSWORD is empty")
	}

	t.Setenv("OWNER_PASSWORD", "secret")
	got, err := ownerFromEnv()
	if err != nil {
		t.Fatal(err)
	}
	if got != testOwner {
		t.Fatalf("credentials = %+v", got)
	}
}

func TestLoginReturnsTokenForValidCredentials(t *testing.T) {
	srv := newTestServer(t)

	if token := login(t, srv); token == "" {
		t.Fatal("empty token")
	}
}

func TestLoginRejectsWrongCredentials(t *testing.T) {
	srv := newTestServer(t)

	resp := postJSON(t, srv.URL+"/api/auth/login", map[string]string{"login": "owner", "password": "wrong"}, "")
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusUnauthorized)
	}
}

func TestCreateEventTypeWithoutTokenIsUnauthorized(t *testing.T) {
	srv := newTestServer(t)

	resp := postJSON(t, srv.URL+"/api/event-types", validEventType(), "")
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusUnauthorized)
	}
}

func TestCreateEventTypeWithUnknownTokenIsUnauthorized(t *testing.T) {
	srv := newTestServer(t)

	resp := postJSON(t, srv.URL+"/api/event-types", validEventType(), "unknown")
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusUnauthorized)
	}
}

func TestCreateEventTypeReturnsCreatedObject(t *testing.T) {
	srv := newTestServer(t)
	token := login(t, srv)

	resp := postJSON(t, srv.URL+"/api/event-types", validEventType(), token)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}
	var created struct {
		ID          string  `json:"id"`
		Title       string  `json:"title"`
		Duration    int     `json:"duration"`
		Description *string `json:"description"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&created); err != nil {
		t.Fatal(err)
	}
	if created.ID == "" {
		t.Fatal("id is empty")
	}
	if created.Title != "Консультация" || created.Duration != 30 {
		t.Fatalf("created = %+v", created)
	}
	if created.Description == nil || *created.Description != "Про Go" {
		t.Fatalf("description = %v", created.Description)
	}
}

func TestCreateEventTypeWithoutDescription(t *testing.T) {
	srv := newTestServer(t)
	token := login(t, srv)

	resp := postJSON(t, srv.URL+"/api/event-types", map[string]any{"title": "Созвон", "duration": 15}, token)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}
}

func TestCreateEventTypeRejectsInvalidFields(t *testing.T) {
	srv := newTestServer(t)
	token := login(t, srv)

	cases := map[string]map[string]any{
		"empty title":         {"title": "   ", "duration": 30},
		"title too long":      {"title": strings.Repeat("я", 251), "duration": 30},
		"description long":    {"title": "Созвон", "duration": 30, "description": strings.Repeat("a", 501)},
		"duration not listed": {"title": "Созвон", "duration": 20},
		"duration missing":    {"title": "Созвон"},
	}
	for name, body := range cases {
		t.Run(name, func(t *testing.T) {
			resp := postJSON(t, srv.URL+"/api/event-types", body, token)
			if resp.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusBadRequest)
			}
		})
	}
}

func TestTitleAndDescriptionLimitsAreInclusive(t *testing.T) {
	srv := newTestServer(t)
	token := login(t, srv)

	resp := postJSON(t, srv.URL+"/api/event-types", map[string]any{
		"title":       strings.Repeat("я", 250),
		"duration":    60,
		"description": strings.Repeat("a", 500),
	}, token)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}
}

func TestCreatedEventTypeAppearsInList(t *testing.T) {
	srv := newTestServer(t)
	token := login(t, srv)

	if resp := postJSON(t, srv.URL+"/api/event-types", validEventType(), token); resp.StatusCode != http.StatusCreated {
		t.Fatalf("create status = %d, want %d", resp.StatusCode, http.StatusCreated)
	}

	resp, err := http.Get(srv.URL + "/api/event-types")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("list status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
	var list []struct {
		Title string `json:"title"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].Title != "Консультация" {
		t.Fatalf("list = %+v", list)
	}
}
