package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class UserServiceTest {
    private UserRepository repository;
    private UserService service;

    @BeforeEach
    void setUp() {
        repository = mock(UserRepository.class);
        service = new UserService(repository);
    }

    @Test
    void greetsAnActiveUser() {
        when(repository.findById(7L)).thenReturn(Optional.of(new User(7L, "Ana", true)));
        assertEquals("Welcome back, Ana", service.greeting(7L));
    }

    @Test
    void refusesADisabledAccount() {
        when(repository.findById(8L)).thenReturn(Optional.of(new User(8L, "Ben", false)));
        assertThrows(AccountDisabledException.class, () -> service.greeting(8L));
    }

    @Test
    void registerSavesTheUser() {
        service.register("Cleo", "cleo@example.test");
        verify(repository).save(any());
    }

    @Test
    void unknownUserGetsADefaultGreeting() {
        when(repository.findById(99L)).thenReturn(Optional.empty());
        assertEquals("Welcome, guest", service.greeting(99L));
    }
}
