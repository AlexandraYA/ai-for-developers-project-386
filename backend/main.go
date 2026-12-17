package main

import (
	"context"
	"log"
	"net/http"

	"ai-for-developers-project-386/backend/api"
)

type server struct {
	eventTypes []api.EventType
}

func (server) GetHealth(_ context.Context, _ api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return api.GetHealth200JSONResponse{Status: api.Ok}, nil
}

func (s server) ListEventTypes(_ context.Context, _ api.ListEventTypesRequestObject) (api.ListEventTypesResponseObject, error) {
	return api.ListEventTypes200JSONResponse(append([]api.EventType{}, s.eventTypes...)), nil
}

func newMux() http.Handler {
	return newMuxWith(nil)
}

func newMuxWith(eventTypes []api.EventType) http.Handler {
	return api.Handler(api.NewStrictHandler(server{eventTypes: eventTypes}, nil))
}

func main() {
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", newMux()))
}
