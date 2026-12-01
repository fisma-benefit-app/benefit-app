package fi.fisma.backend.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class InstantUtcTimestampConverterTest {

  private final InstantUtcTimestampConverter converter = new InstantUtcTimestampConverter();

  @Test
  void storesInstantAsUtcLocalDateTimeAndRestoresTheSameInstant() {
    Instant instant = Instant.parse("2026-12-01T07:04:05.123456Z");

    LocalDateTime databaseValue = converter.convertToDatabaseColumn(instant);

    assertThat(databaseValue).isEqualTo(LocalDateTime.of(2026, 12, 1, 7, 4, 5, 123456000));
    assertThat(converter.convertToEntityAttribute(databaseValue)).isEqualTo(instant);
  }

  @Test
  void convertsNullValues() {
    assertThat(converter.convertToDatabaseColumn(null)).isNull();
    assertThat(converter.convertToEntityAttribute(null)).isNull();
  }

  @Test
  void convertsUtcTimestampToInstant() {
    LocalDateTime utcDateTime = LocalDateTime.of(2026, 12, 1, 7, 4, 5);

    assertThat(converter.convertToEntityAttribute(utcDateTime))
        .isEqualTo(utcDateTime.toInstant(ZoneOffset.UTC));
  }
}
