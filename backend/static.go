package main

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

func newHandler(owner ownerCredentials, staticDir string) http.Handler {
	api := newMux(owner)
	if staticDir == "" {
		return api
	}
	static := staticHandler(staticDir)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			api.ServeHTTP(w, r)
			return
		}
		static.ServeHTTP(w, r)
	})
}

func staticHandler(dir string) http.Handler {
	files := http.FileServer(http.Dir(dir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := path.Clean("/" + r.URL.Path)
		if path.Ext(name) != "" || isFile(filepath.Join(dir, filepath.FromSlash(name))) {
			files.ServeHTTP(w, r)
			return
		}
		index, err := os.ReadFile(filepath.Join(dir, "index.html"))
		if err != nil {
			http.Error(w, "index.html not found", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(index)
	})
}

func isFile(name string) bool {
	info, err := os.Stat(name)
	return err == nil && !info.IsDir()
}
