package com.vitta.backend.auth.config;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

import com.vitta.backend.auth.service.JwtTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.security.authentication.AbstractAuthenticationToken;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The beans of {@link JwtConfig} working together, without a Spring context: a token issued
 * by {@link JwtTokenService} is accepted by the decoder and mapped to {@code ROLE_ADMIN}, which
 * is what {@code SecurityConfig} requires on {@code /api/admin/**}.
 */
class JwtConfigTest {

	private static final String SECRET = "test-only-jwt-secret-not-used-anywhere-else-0123456789";

	private final JwtConfig config = new JwtConfig();

	private final JwtProperties properties = new JwtProperties(SECRET, Duration.ofHours(8));

	private final JwtDecoder decoder = config.jwtDecoder(properties);

	@Test
	void issuedTokenIsAcceptedAndMappedToRoleAdmin() {
		String token = issuer(Clock.systemUTC()).issueAdminToken("admin@vitta.test").token();

		Jwt jwt = decoder.decode(token);
		AbstractAuthenticationToken authentication = config.jwtAuthenticationConverter().convert(jwt);

		assertThat(authentication.getName()).isEqualTo("admin@vitta.test");
		assertThat(authentication.getAuthorities()).extracting(GrantedAuthority::getAuthority)
			.filteredOn(authority -> authority.startsWith("ROLE_"))
			.containsExactly("ROLE_ADMIN");
	}

	@Test
	void expiredTokenIsRejected() {
		// Issued a day ago with an 8 h lifetime, well past the decoder's default clock skew.
		Clock yesterday = Clock.fixed(Instant.now().minus(1, ChronoUnit.DAYS), ZoneOffset.UTC);
		String token = issuer(yesterday).issueAdminToken("admin@vitta.test").token();

		assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtValidationException.class)
			.hasMessageContaining("expired");
	}

	@Test
	void tokenWithoutRolesGetsNoRole() {
		Jwt jwt = Jwt.withTokenValue("token")
			.header("alg", "HS256")
			.subject("someone@vitta.test")
			.issuedAt(Instant.now())
			.expiresAt(Instant.now().plusSeconds(60))
			.build();

		// Spring Security also adds a FACTOR_BEARER authority on its own; that one is not a role.
		assertThat(config.jwtAuthenticationConverter().convert(jwt).getAuthorities())
			.extracting(GrantedAuthority::getAuthority)
			.noneMatch(authority -> authority.startsWith("ROLE_"));
	}

	private JwtTokenService issuer(Clock clock) {
		return new JwtTokenService(config.jwtEncoder(properties), properties, clock);
	}

}
