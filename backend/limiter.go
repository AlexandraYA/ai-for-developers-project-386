package main

import "net/http"

const maxConcurrentRequests = 10

func limitConcurrency(next http.Handler, limit int) http.Handler {
	slots := make(chan struct{}, limit)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
			next.ServeHTTP(w, r)
		default:
			writeAPIError(w, http.StatusTooManyRequests, "Слишком много запросов, попробуйте позже")
		}
	})
}
