package com.vitta.backend.auth.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import com.vitta.backend.auth.dto.LoginRequest;
import com.vitta.backend.auth.dto.LoginResponse;
import com.vitta.backend.auth.entity.AdminUser;
import com.vitta.backend.auth.exception.InvalidCredentialsException;
import com.vitta.backend.auth.exception.TooManyLoginAttemptsException;
import com.vitta.backend.auth.repository.AdminUserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.then;
import static org.mockito.BDDMockito.willThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

	private static final String IP = "10.0.0.1";

	private static final String EMAIL = "admin@vitta.test";

	private static final String PASSWORD = "correct-horse-battery";

	private static final String STORED_HASH = "$2a$10$stored";

	private static final String DUMMY_HASH = "$2a$10$dummy";

	private static final LoginResponse TOKEN = new LoginResponse("jwt-token", Instant.parse("2026-12-13T20:00:00Z"));

	@Mock
	private AdminUserRepository adminUserRepository;

	@Mock
	private PasswordEncoder passwordEncoder;

	@Mock
	private JwtTokenService jwtTokenService;

	@Mock
	private LoginAttemptLimiter loginAttemptLimiter;

	private AuthService authService;

	@BeforeEach
	void setUp() {
		// The constructor hashes a random value once, to compare against when the email is unknown.
		given(passwordEncoder.encode(anyString())).willReturn(DUMMY_HASH);
		authService = new AuthService(adminUserRepository, passwordEncoder, jwtTokenService, loginAttemptLimiter);
	}

	@Test
	void issuesTokenForValidCredentials() {
		givenAdmin(EMAIL, STORED_HASH);
		given(passwordEncoder.matches(PASSWORD, STORED_HASH)).willReturn(true);
		given(jwtTokenService.issueAdminToken(EMAIL)).willReturn(TOKEN);

		LoginResponse response = authService.login(new LoginRequest(EMAIL, PASSWORD), IP);

		assertThat(response).isEqualTo(TOKEN);
	}

	@Test
	void normalizesTheEmailBeforeCheckingLimitsAndLookingUpTheAdmin() {
		givenAdmin(EMAIL, STORED_HASH);
		given(passwordEncoder.matches(PASSWORD, STORED_HASH)).willReturn(true);
		given(jwtTokenService.issueAdminToken(EMAIL)).willReturn(TOKEN);

		authService.login(new LoginRequest("  Admin@VITTA.test ", PASSWORD), IP);

		then(loginAttemptLimiter).should().checkAllowed(IP, EMAIL);
		then(adminUserRepository).should().findByEmail(EMAIL);
		then(loginAttemptLimiter).should().reset(EMAIL);
	}

	@Test
	void issuesTheTokenForTheStoredEmail() {
		givenAdmin(EMAIL, STORED_HASH);
		given(passwordEncoder.matches(PASSWORD, STORED_HASH)).willReturn(true);
		given(jwtTokenService.issueAdminToken(EMAIL)).willReturn(TOKEN);

		authService.login(new LoginRequest("ADMIN@vitta.test", PASSWORD), IP);

		then(jwtTokenService).should().issueAdminToken(EMAIL);
	}

	@Test
	void successfulLoginResetsTheAccountFailuresAndRecordsNoFailure() {
		givenAdmin(EMAIL, STORED_HASH);
		given(passwordEncoder.matches(PASSWORD, STORED_HASH)).willReturn(true);
		given(jwtTokenService.issueAdminToken(EMAIL)).willReturn(TOKEN);

		authService.login(new LoginRequest(EMAIL, PASSWORD), IP);

		InOrder order = inOrder(loginAttemptLimiter, jwtTokenService);
		order.verify(loginAttemptLimiter).checkAllowed(IP, EMAIL);
		order.verify(loginAttemptLimiter).reset(EMAIL);
		order.verify(jwtTokenService).issueAdminToken(EMAIL);
		then(loginAttemptLimiter).should(never()).recordFailure(anyString(), anyString());
	}

	@Test
	void rejectsWrongPasswordAndRecordsTheFailure() {
		givenAdmin(EMAIL, STORED_HASH);
		given(passwordEncoder.matches("wrong-password", STORED_HASH)).willReturn(false);

		assertThatThrownBy(() -> authService.login(new LoginRequest(EMAIL, "wrong-password"), IP))
			.isInstanceOf(InvalidCredentialsException.class);

		then(loginAttemptLimiter).should().recordFailure(IP, EMAIL);
		then(loginAttemptLimiter).should(never()).reset(anyString());
		then(jwtTokenService).shouldHaveNoInteractions();
	}

	@Test
	void rejectsUnknownEmailWithTheSameErrorAsAWrongPassword() {
		given(adminUserRepository.findByEmail("nobody@vitta.test")).willReturn(Optional.empty());

		assertThatThrownBy(() -> authService.login(new LoginRequest("nobody@vitta.test", PASSWORD), IP))
			.isInstanceOf(InvalidCredentialsException.class)
			.hasMessage(new InvalidCredentialsException().getMessage());

		then(loginAttemptLimiter).should().recordFailure(IP, "nobody@vitta.test");
		then(jwtTokenService).shouldHaveNoInteractions();
	}

	@Test
	void unknownEmailStillRunsAPasswordComparisonToKeepTimingUniform() {
		given(adminUserRepository.findByEmail("nobody@vitta.test")).willReturn(Optional.empty());

		assertThatThrownBy(() -> authService.login(new LoginRequest("nobody@vitta.test", PASSWORD), IP))
			.isInstanceOf(InvalidCredentialsException.class);

		then(passwordEncoder).should().matches(PASSWORD, DUMMY_HASH);
	}

	@Test
	void unknownEmailFailsEvenIfTheDummyHashWouldMatch() {
		given(adminUserRepository.findByEmail("nobody@vitta.test")).willReturn(Optional.empty());
		given(passwordEncoder.matches(PASSWORD, DUMMY_HASH)).willReturn(true);

		assertThatThrownBy(() -> authService.login(new LoginRequest("nobody@vitta.test", PASSWORD), IP))
			.isInstanceOf(InvalidCredentialsException.class);

		then(jwtTokenService).shouldHaveNoInteractions();
	}

	@Test
	void treatsAPasswordTheEncoderCannotHandleAsInvalidCredentials() {
		// BCrypt rejects passwords over 72 bytes (possible with multi-byte characters within 72 chars).
		givenAdmin(EMAIL, STORED_HASH);
		String longPassword = "ñ".repeat(72);
		willThrow(new IllegalArgumentException("password cannot be more than 72 bytes")).given(passwordEncoder)
			.matches(longPassword, STORED_HASH);

		assertThatThrownBy(() -> authService.login(new LoginRequest(EMAIL, longPassword), IP))
			.isInstanceOf(InvalidCredentialsException.class);

		then(loginAttemptLimiter).should().recordFailure(IP, EMAIL);
	}

	@Test
	void blockedAttemptFailsBeforeTouchingTheDatabaseOrThePassword() {
		willThrow(new TooManyLoginAttemptsException(Duration.ofSeconds(30))).given(loginAttemptLimiter)
			.checkAllowed(IP, EMAIL);

		assertThatThrownBy(() -> authService.login(new LoginRequest(EMAIL, PASSWORD), IP))
			.isInstanceOf(TooManyLoginAttemptsException.class);

		then(adminUserRepository).shouldHaveNoInteractions();
		then(passwordEncoder).should(never()).matches(any(), any());
		then(loginAttemptLimiter).should(never()).recordFailure(anyString(), anyString());
		then(jwtTokenService).shouldHaveNoInteractions();
	}

	private void givenAdmin(String email, String hash) {
		given(adminUserRepository.findByEmail(email)).willReturn(Optional.of(new AdminUser(email, hash)));
	}

}
