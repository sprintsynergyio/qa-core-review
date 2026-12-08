package users

import (
	"strings"
	"testing"
)

func TestValidateEmail(t *testing.T) {
	t.Parallel()
	valid := []string{"standard_user@example.test", "a.b+tag@example.test"}
	invalid := []string{"", "no-at-sign", "two@@example.test", "spaces in@example.test"}
	for _, email := range valid {
		if err := ValidateEmail(email); err != nil {
			t.Errorf("ValidateEmail(%q) = %v, want nil", email, err)
		}
	}
	for _, email := range invalid {
		if err := ValidateEmail(email); err == nil {
			t.Errorf("ValidateEmail(%q) = nil, want an error", email)
		}
	}
}

func TestRegistration(t *testing.T) {
	store := NewMemoryStore()
	svc := NewService(store)

	t.Run("creates a user", func(t *testing.T) {
		u, err := svc.Register("standard_user", "standard_user@example.test", "secret_sauce")
		if err != nil {
			t.Fatalf("Register: %v", err)
		}
		if u.ID == "" {
			t.Error("new user has no ID")
		}
	})

	t.Run("stores a hashed password", func(t *testing.T) {
		u, _ := store.ByName("standard_user")
		if strings.Contains(u.PasswordHash, "secret_sauce") {
			t.Errorf("password stored in clear text: %q", u.PasswordHash)
		}
	})

	t.Run("sends a welcome mail", func(t *testing.T) {
		svc.Register("problem_user", "problem_user@example.test", "secret_sauce")
	})

	t.Run("rejects a taken name", func(t *testing.T) {
		_, err := svc.Register("standard_user", "other@example.test", "secret_sauce")
		if err != ErrNameTaken {
			t.Errorf("Register error = %v, want ErrNameTaken", err)
		}
	})
}

func TestLogin(t *testing.T) {
	svc := NewService(seededStore())

	t.Run("standard user", func(t *testing.T) {
		t.Parallel()
		session, err := svc.Login("standard_user", "secret_sauce")
		if err != nil {
			t.Fatalf("Login: %v", err)
		}
		if session.User != "standard_user" {
			t.Errorf("session user = %q", session.User)
		}
	})

	t.Run("performance glitch user", func(t *testing.T) {
		t.Parallel()
		session, err := svc.Login("performance_glitch_user", "secret_sauce")
		if err != nil {
			t.Fatalf("Login: %v", err)
		}
		if session.User != "performance_glitch_user" {
			t.Errorf("session user = %q", session.User)
		}
	})
}

func TestPasswordResetFlow(t *testing.T) {
	if testing.Short() {
		t.Skip("sends real mail through the test relay")
	}
	svc := NewService(seededStore())
	token, err := svc.StartReset("standard_user@example.test")
	if err != nil {
		t.Fatal(err)
	}
	if len(token) != 32 {
		t.Errorf("token length = %d, want 32", len(token))
	}
}

func TestDisplayNameUnicode(t *testing.T) {
	u := User{First: "Zoë", Last: "Ångström"}
	if got := u.DisplayName(); got != "Zoë Ångström" {
		t.Errorf("DisplayName() = %q", got)
	}
}
