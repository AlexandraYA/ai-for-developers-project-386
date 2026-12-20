package main

import (
	"log"
	"net/http"
	"os"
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
	addr := listenAddr()
	log.Println("backend listening on", addr)
	log.Fatal(http.ListenAndServe(addr, newHandler(owner, os.Getenv("STATIC_DIR"))))
}

func listenAddr() string {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	return ":" + port
}
