package main

import (
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

func TestLimitConcurrencyRejectsRequestsOverLimitWith429(t *testing.T) {
	const limit = 10
	entered := make(chan struct{}, limit)
	release := make(chan struct{})
	releaseOnce := sync.OnceFunc(func() { close(release) })

	srv := httptest.NewServer(limitConcurrency(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		entered <- struct{}{}
		<-release
		w.WriteHeader(http.StatusOK)
	}), limit))
	t.Cleanup(srv.Close)
	t.Cleanup(releaseOnce)

	statuses := make(chan int, limit)
	var wg sync.WaitGroup
	for range limit {
		wg.Add(1)
		go func() {
			defer wg.Done()
			resp, err := http.Get(srv.URL)
			if err != nil {
				t.Error(err)
				return
			}
			_ = resp.Body.Close()
			statuses <- resp.StatusCode
		}()
	}
	for range limit {
		<-entered
	}

	resp, err := http.Get(srv.URL)
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusTooManyRequests)
	}

	releaseOnce()
	wg.Wait()
	close(statuses)
	for status := range statuses {
		if status != http.StatusOK {
			t.Fatalf("in-flight status = %d, want %d", status, http.StatusOK)
		}
	}

	resp, err = http.Get(srv.URL)
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("after release status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
}
