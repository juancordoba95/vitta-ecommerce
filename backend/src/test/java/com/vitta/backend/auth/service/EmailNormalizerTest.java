package com.vitta.backend.auth.service;

import java.util.Locale;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

class EmailNormalizerTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = { "admin@vitta.test|admin@vitta.test", "Admin@Vitta.TEST|admin@vitta.test",
			"'  admin@vitta.test  '|admin@vitta.test", "'\tADMIN@vitta.test\n'|admin@vitta.test" })
	void trimsAndLowercases(String raw, String expected) {
		assertThat(EmailNormalizer.normalize(raw)).isEqualTo(expected);
	}

	@Test
	void ignoresTheDefaultLocale() {
		// In Turkish, "I".toLowerCase() is a dotless "ı", which would turn ADMIN into "admın".
		Locale original = Locale.getDefault();
		try {
			Locale.setDefault(Locale.forLanguageTag("tr-TR"));

			assertThat(EmailNormalizer.normalize("ADMIN@VITTA.TEST")).isEqualTo("admin@vitta.test");
		}
		finally {
			Locale.setDefault(original);
		}
	}

}
