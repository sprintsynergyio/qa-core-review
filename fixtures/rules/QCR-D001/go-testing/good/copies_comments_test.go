package shop

import (
	"testing"
)

func TestLogin(t *testing.T) {
	for _, user := range []string{"standard_user", "performance_glitch_user"} {
		t.Run(user, func(t *testing.T) {
			s, err := Login(user, "secret_sauce")
			if err != nil || s.User != user {
				t.Fatalf("Login = %v, %v", s, err)
			}
		})
	}
}
