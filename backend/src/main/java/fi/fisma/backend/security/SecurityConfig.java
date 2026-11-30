package fi.fisma.backend.security;

import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import fi.fisma.backend.config.InvalidConfigurationException;
import fi.fisma.backend.repository.AppUserRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.RSAPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.ObjectPostProcessor;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.access.BearerTokenAccessDeniedHandler;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationConverter;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.AndRequestMatcher;
import org.springframework.security.web.util.matcher.RequestHeaderRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {
  private final UserDetailsServiceImpl userDetailsService;
  private final LoginAttemptThrottleService loginAttemptThrottleService;

  static final String LOGIN_HEADER = "X-Benefit-Login";

  private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

  /**
   * Scheme, host and optional port. Spring strips a trailing slash itself, so that's allowed, but a
   * path never matches a browser's {@code Origin} header.
   */
  private static final Pattern ORIGIN = Pattern.compile("https?://[^/\\s]+/?");

  /** SHA-256 of the public half of the committed dev key ({@code jwt.dev-private-key}). */
  static final String DEV_KEY_FINGERPRINT = "FWDTlTwRVdCSucrIZKnkAU9Vpq6b6A8nEceECQ+EAmg=";

  @Value("${cors.allowed-origins}")
  List<String> allowedOrigins;

  /** Uses the dev profile's committed key when {@code JWT_PRIVATE_KEY} is not set. */
  @Bean
  public RSAPrivateKey privateKey(
      @Value("${jwt.private.key:}") String privateKey,
      @Value("${jwt.dev-private-key:}") String devPrivateKey) {
    try {
      return parsePrivateKey(privateKey.isBlank() ? devPrivateKey : privateKey);
    } catch (Exception exception) {
      throw new InvalidConfigurationException(
          "JWT_PRIVATE_KEY is not a valid RSA private key (" + exception + ").",
          "Set the whole PKCS#8 PEM (-----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----),"
              + " quoted, with its line breaks.",
          exception);
    }
  }

  /**
   * Derived from the private key, so each environment's {@code JWT_PRIVATE_KEY} is its whole key
   * pair and a token signed by another environment fails verification.
   */
  @Bean
  public RSAPublicKey publicKey(RSAPrivateKey privateKey, Environment environment)
      throws Exception {
    if (!(privateKey instanceof RSAPrivateCrtKey crtKey)) {
      throw new InvalidConfigurationException(
          "JWT_PRIVATE_KEY doesn't contain its public key.",
          "Generate a full key with: openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048");
    }
    var spec = new RSAPublicKeySpec(crtKey.getModulus(), crtKey.getPublicExponent());
    var publicKey = (RSAPublicKey) KeyFactory.getInstance("RSA").generatePublic(spec);

    if (!environment.acceptsProfiles(Profiles.of("dev"))
        && DEV_KEY_FINGERPRINT.equals(fingerprint(publicKey))) {
      throw new InvalidConfigurationException(
          "JWT_PRIVATE_KEY is the public dev key from application-dev.yaml, which anyone can use"
              + " to sign tokens.",
          "Generate this environment's own key with: openssl genpkey -algorithm RSA -pkeyopt"
              + " rsa_keygen_bits:2048");
    }
    return publicKey;
  }

  static String fingerprint(RSAPublicKey publicKey) throws Exception {
    byte[] hash = MessageDigest.getInstance("SHA-256").digest(publicKey.getEncoded());
    return Base64.getEncoder().encodeToString(hash);
  }

  @Bean
  public SecurityFilterChain securityFilterChain(
      HttpSecurity http,
      JwtRevocationFilter jwtRevocationFilter,
      BearerTokenResolver bearerTokenResolver)
      throws Exception {

    var tokenPost = PathPatternRequestMatcher.pathPattern(HttpMethod.POST, "/token");
    var explicitLogin =
        new AndRequestMatcher(tokenPost, new RequestHeaderRequestMatcher(LOGIN_HEADER, "1"));

    http.csrf(
            csrf ->
                csrf.requireCsrfProtectionMatcher(tokenPost)
                    .csrfTokenRepository(new CookieCsrfTokenRepository())
                    // Forms cannot set this header. Cross-origin scripts must pass CORS preflight.
                    .ignoringRequestMatchers(explicitLogin))
        .addFilterBefore(jwtRevocationFilter, SecurityContextHolderFilter.class)
        .authorizeHttpRequests(
            (authorize) ->
                authorize
                    .requestMatchers(HttpMethod.OPTIONS, "/**")
                    .permitAll()
                    .requestMatchers(
                        "/actuator/health",
                        "/v3/api-docs",
                        "/v3/api-docs.yaml",
                        "/v3/api-docs/**",
                        "/swagger-ui.html",
                        "/swagger-ui/**")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .cors(Customizer.withDefaults())
        .httpBasic(
            basic ->
                basic
                    .withObjectPostProcessor(
                        new ObjectPostProcessor<BasicAuthenticationFilter>() {
                          @Override
                          public <T extends BasicAuthenticationFilter> T postProcess(T filter) {
                            var converter = new BasicAuthenticationConverter();
                            filter.setAuthenticationConverter(
                                request ->
                                    explicitLogin.matches(request)
                                        ? converter.convert(request)
                                        : null);
                            return filter;
                          }
                        })
                    .authenticationEntryPoint(
                        (request, response, exception) -> {
                          if (isLockedException(exception)) {
                            response.setStatus(429);
                            response.setContentType("application/json");
                            response
                                .getWriter()
                                .write(
                                    "{\"error\":\"Too many failed login attempts. Please try again later.\"}");
                            return;
                          }
                          // E.g. a database error while loading the user: not the user's fault.
                          if (exception instanceof AuthenticationServiceException) {
                            log.error("Login failed: authentication service error", exception);
                            response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
                            response.setContentType("application/json");
                            response
                                .getWriter()
                                .write(
                                    "{\"error\":\"Login is temporarily unavailable. Please try again later.\"}");
                            return;
                          }
                          response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                          response.setContentType("application/json");
                          response.getWriter().write("{\"error\":\"Unauthorized\"}");
                        }))
        .oauth2ResourceServer(
            oauth2 ->
                oauth2.bearerTokenResolver(bearerTokenResolver).jwt(Customizer.withDefaults()))
        .sessionManagement(
            (session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .exceptionHandling(
            (exceptions) -> exceptions.accessDeniedHandler(new BearerTokenAccessDeniedHandler()));
    // @formatter:on
    return http.build();
  }

  @Bean
  BearerTokenResolver bearerTokenResolver() {
    return new DefaultBearerTokenResolver();
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  public DaoAuthenticationProvider authenticationProvider() {
    var authProvider =
        new DaoAuthenticationProvider(userDetailsService) {
          @Override
          protected void additionalAuthenticationChecks(
              org.springframework.security.core.userdetails.UserDetails userDetails,
              UsernamePasswordAuthenticationToken authentication) {
            try {
              super.additionalAuthenticationChecks(userDetails, authentication);
              loginAttemptThrottleService.reset(userDetails.getUsername());
            } catch (BadCredentialsException exception) {
              if (loginAttemptThrottleService.recordFailure(userDetails.getUsername())) {
                throw new LockedException(
                    "Too many failed login attempts for user "
                        + userDetails.getUsername()
                        + ". Please try again later.",
                    exception);
              }
              throw exception;
            }
          }
        };
    authProvider.setPasswordEncoder(passwordEncoder());
    authProvider.setHideUserNotFoundExceptions(true);
    return authProvider;
  }

  @Bean
  JwtDecoder jwtDecoder(RSAPublicKey publicKey, AppUserRepository appUserRepository) {
    var decoder = NimbusJwtDecoder.withPublicKey(publicKey).build();
    decoder.setJwtValidator(
        new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefault(), new AccountSessionValidator(appUserRepository)));
    return decoder;
  }

  @Bean
  JwtEncoder jwtEncoder(RSAPrivateKey privateKey, RSAPublicKey publicKey) {
    JWK jwk = new RSAKey.Builder(publicKey).privateKey(privateKey).build();
    JWKSource<SecurityContext> jwks = new ImmutableJWKSet<>(new JWKSet(jwk));
    return new NimbusJwtEncoder(jwks);
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration configuration = new CorsConfiguration();
    configuration.setAllowedOrigins(validateAllowedOrigins(allowedOrigins));
    log.info("CORS allowed origins: {}", allowedOrigins);
    configuration.setAllowedMethods(
        Arrays.asList(
            HttpMethod.GET.name(),
            HttpMethod.POST.name(),
            HttpMethod.PUT.name(),
            HttpMethod.DELETE.name(),
            HttpMethod.OPTIONS.name()));
    configuration.setAllowedHeaders(List.of("*"));
    configuration.setExposedHeaders(List.of("Location", "Authorization"));
    // configuration.setAllowCredentials(true);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", configuration);
    return source;
  }

  /**
   * Rejects origins that could never match a browser's {@code Origin} header, such as {@code
   * https://fisma-benefit-app.github.io/benefit-app} with a path. Those would otherwise start fine
   * and then fail every request with a CORS error in the browser only.
   */
  static List<String> validateAllowedOrigins(List<String> origins) {
    if (origins.isEmpty()) {
      throw new InvalidConfigurationException(
          "CORS_ALLOWED_ORIGINS is set but empty.",
          "Set it to the origins the frontend is opened from, e.g."
              + " http://203.0.113.10,http://localhost:5173, or unset it to use the defaults.");
    }
    List<String> invalid =
        origins.stream().filter(origin -> !ORIGIN.matcher(origin).matches()).toList();
    if (!invalid.isEmpty()) {
      throw new InvalidConfigurationException(
          "CORS_ALLOWED_ORIGINS contains invalid origins: " + invalid + ".",
          "Set CORS_ALLOWED_ORIGINS to a comma-separated list of the exact origins the frontend is"
              + " opened from: scheme, host and optional port, with no path, e.g."
              + " http://203.0.113.10,http://localhost:5173. '*' isn't allowed because requests"
              + " carry credentials.");
    }
    return origins;
  }

  private boolean isLockedException(Exception exception) {
    Throwable current = exception;
    while (current != null) {
      if (current instanceof org.springframework.security.authentication.LockedException) {
        return true;
      }
      current = current.getCause();
    }
    return false;
  }

  private RSAPrivateKey parsePrivateKey(String privateKeyStr) throws Exception {
    String privateKeyPEM =
        privateKeyStr
            .replace("\\n", "\n")
            .replace("-----BEGIN PRIVATE KEY-----", "")
            .replace("-----END PRIVATE KEY-----", "")
            .replaceAll("\\s+", "");

    byte[] decodedKey = Base64.getDecoder().decode(privateKeyPEM);
    PKCS8EncodedKeySpec keySpec = new PKCS8EncodedKeySpec(decodedKey);
    KeyFactory keyFactory = KeyFactory.getInstance("RSA");

    return (RSAPrivateKey) keyFactory.generatePrivate(keySpec);
  }
}
