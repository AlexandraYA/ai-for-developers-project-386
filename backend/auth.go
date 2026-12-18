package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"os"
	"strings"
)

type ownerCredentials struct {
	login    string
	password string
}

func ownerFromEnv() (ownerCredentials, error) {
	owner := ownerCredentials{
		login:    os.Getenv("OWNER_LOGIN"),
		password: os.Getenv("OWNER_PASSWORD"),
	}
	if owner.login == "" || owner.password == "" {
		return ownerCredentials{}, errors.New("OWNER_LOGIN и OWNER_PASSWORD должны быть заданы")
	}
	return owner, nil
}

func (o ownerCredentials) matches(login, password string) bool {
	loginOK := subtle.ConstantTimeCompare([]byte(login), []byte(o.login)) == 1
	passwordOK := subtle.ConstantTimeCompare([]byte(password), []byte(o.password)) == 1
	return loginOK && passwordOK
}

func newToken() (string, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	return hex.EncodeToString(raw), nil
}

func (s *server) authorized(header *string) bool {
	if header == nil {
		return false
	}
	token, ok := strings.CutPrefix(*header, "Bearer ")
	if !ok {
		return false
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	_, ok = s.tokens[token]
	return ok
}
