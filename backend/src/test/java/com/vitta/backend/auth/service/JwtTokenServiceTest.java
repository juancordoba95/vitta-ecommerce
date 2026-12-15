package com.vitta.backend.auth.service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.vitta.backend.auth.config.JwtConfig;
import com.vitta.backend.auth.config.JwtProperties;
import com.vitta.backend.auth.dto.LoginResponse;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Encodes with the real Nimbus encoder (no Spring context) and decodes the result, so the test
 * checks the token itself rather than calls on a mock.
 */
class JwtTokenServiceTest {

	private static final String SECRET = "test-only-jwt-secret-not-used-anywhere-else-0123456789";

	private static final Instant NOW = Instant.parse("2026-12-13T12:00:00Z");

	private final JwtProperties properties = new JwtProperties(SECRET, Duration.ofHours(8));

	private final JwtTokenService service = new JwtTokenService(
			NimbusJwtEncoder.withSecretKey(key(SECRET)).algorithm(MacAlgorithm.HS256).build(), properties,
			Clock.fixed(NOW, ZoneOffset.UTC));

	@Test
	void expiresAfterTheConfiguredLifetime() {
		LoginResponse response = service.issueAdminToken("admin@vitta.test");

		assertThat(response.expiresAt()).isEqualTo(NOW.plus(Duration.ofHours(8)));
	}

	@Test
	void tokenCarriesIssuerSubjectRoleAndTimestamps() {
		LoginResponse response = service.issueAdminToken("admin@vitta.test");

		Jwt jwt = decode(response.token(), SECRET);
		assertThat(jwt.getClaimAsString("iss")).isEqualTo(JwtTokenService.ISSUER);
		assertThat(jwt.getSubject()).isEqualTo("admin@vitta.test");
		assertThat(jwt.getClaimAsStringList(JwtConfig.ROLES_CLAIM)).containsExactly(JwtTokenService.ADMIN_ROLE);
		assertThat(jwt.getIssuedAt()).isEqualTo(NOW);
		assertThat(jwt.getExpiresAt()).isEqualTo(response.expiresAt());
	}

	@Test
	void signsWithHs256() {
		Jwt jwt = decode(service.issueAdminToken("admin@vitta.test").token(), SECRET);

		assertThat(jwt.getHeaders()).containsEntry("alg", "HS256");
	}

	@Test
	void tokenSignedWithAnotherSecretIsRejected() {
		String token = service.issueAdminToken("admin@vitta.test").token();

		assertThatThrownBy(() -> decode(token, "another-secret-of-at-least-thirty-two-bytes!!"))
			.isInstanceOf(BadJwtException.class);
	}

	@Test
	void tamperedPayloadIsRejected() {
		String[] parts = service.issueAdminToken("admin@vitta.test").token().split("\\.");
		String forgedPayload = Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString("{\"sub\":\"attacker@evil.test\",\"roles\":[\"ADMIN\"]}".getBytes(StandardCharsets.UTF_8));

		assertThatThrownBy(() -> decode(parts[0] + "." + forgedPayload + "." + parts[2], SECRET))
			.isInstanceOf(BadJwtException.class);
	}

	@Test
	void honoursACustomLifetime() {
		JwtTokenService shortLived = new JwtTokenService(
				NimbusJwtEncoder.withSecretKey(key(SECRET)).algorithm(MacAlgorithm.HS256).build(),
				new JwtProperties(SECRET, Duration.ofMinutes(30)), Clock.fixed(NOW, ZoneOffset.UTC));

		assertThat(shortLived.issueAdminToken("admin@vitta.test").expiresAt()).isEqualTo(NOW.plusSeconds(1800));
	}

	/** Decodes checking the signature and issuer only: the fixed clock is in the past. */
	private static Jwt decode(String token, String secret) {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key(secret)).macAlgorithm(MacAlgorithm.HS256).build();
		decoder.setJwtValidator(new JwtIssuerValidator(JwtTokenService.ISSUER));
		return decoder.decode(token);
	}

	private static SecretKey key(String secret) {
		return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
	}

}
