package shop

import (
	"testing"
)

func TestLoginStandardUser(t *testing.T) {
	s, err := Login("standard_user", "secret_sauce")
	if err != nil || s.User != "standard_user" {
		t.Fatalf("Login = %v, %v", s, err)
	}
}

func TestLoginWorks(t *testing.T) { // expect: QCR-D001
	// the same login, written again
	s, err := Login("standard_user", "secret_sauce")
	if err != nil || s.User != "standard_user" {
		t.Fatalf("Login = %v, %v", s, err)
	}
}
