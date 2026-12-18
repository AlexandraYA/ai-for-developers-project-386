package main

import (
	"log"
	"net/http"
	"time"

	"ai-for-developers-project-386/backend/api"
)

func newMux(owner ownerCredentials) http.Handler {
	return limitConcurrency(apiHandler(&server{
		owner:  owner,
		now:    time.Now,
		tokens: map[string]struct{}{},
	}), maxConcurrentRequests)
}

func apiHandler(s *server) http.Handler {
	return api.HandlerWithOptions(api.NewStrictHandlerWithOptions(s, nil, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  writeBadRequest,
		ResponseErrorHandlerFunc: writeServerError,
	}), api.StdHTTPServerOptions{
		ErrorHandlerFunc: writeBadRequest,
	})
}

func main() {
	owner, err := ownerFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", newMux(owner)))
}
