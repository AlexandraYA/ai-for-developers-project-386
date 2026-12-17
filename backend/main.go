package main

import (
	"context"
	"log"
	"net/http"

	"ai-for-developers-project-386/backend/api"
)

type server struct{}

func (server) GetHealth(_ context.Context, _ api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return api.GetHealth200JSONResponse{Status: api.Ok}, nil
}

func newMux() http.Handler {
	return api.Handler(api.NewStrictHandler(server{}, nil))
}

func main() {
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", newMux()))
}
