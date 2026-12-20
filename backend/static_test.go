package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func newStaticTestDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "assets"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<html>app</html>"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "assets", "app.js"), []byte("console.log(1)"), 0o644); err != nil {
		t.Fatal(err)
	}
	return dir
}

func getBody(t *testing.T, srv *httptest.Server, path string) (int, string, string) {
	t.Helper()
	resp, err := http.Get(srv.URL + path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return resp.StatusCode, resp.Header.Get("Content-Type"), string(body)
}

func TestStaticRoutes(t *testing.T) {
	srv := httptest.NewServer(newHandler(testOwner, newStaticTestDir(t)))
	defer srv.Close()

	t.Run("root serves index.html", func(t *testing.T) {
		status, _, body := getBody(t, srv, "/")
		if status != http.StatusOK || body != "<html>app</html>" {
			t.Fatalf("GET / = %d %q, want 200 index.html", status, body)
		}
	})

	t.Run("spa path serves index.html", func(t *testing.T) {
		status, ct, body := getBody(t, srv, "/some/deep/path")
		if status != http.StatusOK || body != "<html>app</html>" {
			t.Fatalf("GET /some/deep/path = %d %q, want 200 index.html", status, body)
		}
		if ct != "text/html; charset=utf-8" {
			t.Fatalf("Content-Type = %q", ct)
		}
	})

	t.Run("existing asset is served as is", func(t *testing.T) {
		status, _, body := getBody(t, srv, "/assets/app.js")
		if status != http.StatusOK || body != "console.log(1)" {
			t.Fatalf("GET /assets/app.js = %d %q", status, body)
		}
	})

	t.Run("missing asset with extension is 404", func(t *testing.T) {
		status, _, _ := getBody(t, srv, "/assets/missing.js")
		if status != http.StatusNotFound {
			t.Fatalf("status = %d, want 404", status)
		}
	})

	t.Run("api route keeps priority", func(t *testing.T) {
		status, ct, body := getBody(t, srv, "/api/health")
		if status != http.StatusOK || ct != "application/json" {
			t.Fatalf("GET /api/health = %d %q", status, ct)
		}
		var health struct {
			Status string `json:"status"`
		}
		if err := json.Unmarshal([]byte(body), &health); err != nil {
			t.Fatal(err)
		}
		if health.Status != "ok" {
			t.Fatalf("status field = %q, want ok", health.Status)
		}
	})
}

func TestNoStaticDirDoesNotServeFrontend(t *testing.T) {
	srv := httptest.NewServer(newHandler(testOwner, ""))
	defer srv.Close()

	status, _, _ := getBody(t, srv, "/")
	if status != http.StatusNotFound {
		t.Fatalf("GET / without STATIC_DIR = %d, want 404", status)
	}
}
