package com.familyhealth.metrics;

import com.familyhealth.family.FamilyMemberRepository;
import com.familyhealth.family.PatientProfile;
import com.familyhealth.family.PatientProfileRepository;
import com.familyhealth.identity.AppUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class HealthMetricController {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "BLOOD_PRESSURE",
            "BLOOD_SUGAR",
            "WEIGHT",
            "HEART_RATE",
            "SPO2"
    );

    private final HealthMetricRepository metricRepository;
    private final PatientProfileRepository patientRepository;
    private final FamilyMemberRepository memberRepository;

    public HealthMetricController(
            HealthMetricRepository metricRepository,
            PatientProfileRepository patientRepository,
            FamilyMemberRepository memberRepository) {
        this.metricRepository = metricRepository;
        this.patientRepository = patientRepository;
        this.memberRepository = memberRepository;
    }

    public record CreateMetricRequest(
            @NotBlank @Size(max = 50) String metricType,
            @NotNull @DecimalMin("0.1") BigDecimal value,
            BigDecimal secondaryValue,
            @Size(max = 30) String unit,
            @Size(max = 100) String contextLabel,
            Instant measuredAt,
            @Size(max = 500) String notes
    ) {}

    public record HealthMetricDto(
            UUID id,
            UUID patientProfileId,
            String metricType,
            BigDecimal value,
            BigDecimal secondaryValue,
            String unit,
            String contextLabel,
            Instant measuredAt,
            String notes,
            Instant createdAt
    ) {
        public static HealthMetricDto from(HealthMetric m) {
            return new HealthMetricDto(
                    m.getId(),
                    m.getPatientProfileId(),
                    m.getMetricType(),
                    m.getValueNumeric(),
                    m.getSecondaryValueNumeric(),
                    m.getUnit(),
                    m.getContextLabel(),
                    m.getMeasuredAt(),
                    m.getNotes(),
                    m.getCreatedAt()
            );
        }
    }

    @GetMapping("/patients/{patientId}/metrics")
    public List<HealthMetricDto> listMetrics(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @RequestParam(value = "type", required = false) String metricType) {

        assertPatientAccess(currentUser.getUserId(), patientId);

        List<HealthMetric> metrics = (metricType != null && !metricType.isBlank() && !"ALL".equalsIgnoreCase(metricType))
                ? metricRepository.findByPatientProfileIdAndMetricTypeOrderByMeasuredAtDescCreatedAtDesc(
                patientId, metricType.trim().toUpperCase())
                : metricRepository.findByPatientProfileIdOrderByMeasuredAtDescCreatedAtDesc(patientId);

        return metrics.stream().map(HealthMetricDto::from).collect(Collectors.toList());
    }

    @PostMapping("/patients/{patientId}/metrics")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public HealthMetricDto logMetric(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @Valid @RequestBody CreateMetricRequest req) {

        PatientProfile patient = assertPatientAccess(currentUser.getUserId(), patientId);

        String normalizedType = req.metricType().trim().toUpperCase();
        if (!ALLOWED_TYPES.contains(normalizedType)) {
            throw new IllegalArgumentException("Unsupported health metric type: " + req.metricType());
        }

        if ("BLOOD_PRESSURE".equals(normalizedType)) {
            if (req.secondaryValue() == null || req.secondaryValue().compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Both systolic and diastolic values are required for Blood Pressure.");
            }
        }

        String resolvedUnit = (req.unit() != null && !req.unit().isBlank())
                ? req.unit().trim()
                : defaultUnitFor(normalizedType);

        HealthMetric metric = new HealthMetric();
        metric.setFamilyId(patient.getFamilyId());
        metric.setPatientProfileId(patientId);
        metric.setRecordedByUserId(currentUser.getUserId());
        metric.setMetricType(normalizedType);
        metric.setValueNumeric(req.value());
        metric.setSecondaryValueNumeric("BLOOD_PRESSURE".equals(normalizedType) ? req.secondaryValue() : null);
        metric.setUnit(resolvedUnit);
        metric.setContextLabel(clean(req.contextLabel()));
        metric.setMeasuredAt(req.measuredAt() != null ? req.measuredAt() : Instant.now());
        metric.setNotes(clean(req.notes()));

        return HealthMetricDto.from(metricRepository.save(metric));
    }

    @DeleteMapping("/metrics/{metricId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMetric(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID metricId) {

        HealthMetric metric = metricRepository.findById(metricId)
                .orElseThrow(() -> new IllegalArgumentException("Health metric entry not found."));
        assertPatientAccess(currentUser.getUserId(), metric.getPatientProfileId());

        metricRepository.delete(metric);
    }

    private String defaultUnitFor(String metricType) {
        return switch (metricType) {
            case "BLOOD_PRESSURE" -> "mmHg";
            case "BLOOD_SUGAR" -> "mg/dL";
            case "WEIGHT" -> "kg";
            case "HEART_RATE" -> "bpm";
            case "SPO2" -> "%";
            default -> "";
        };
    }

    private String clean(String value) {
        return (value != null && !value.isBlank()) ? value.trim() : null;
    }

    private PatientProfile assertPatientAccess(UUID userId, UUID patientId) {
        PatientProfile patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found."));
        memberRepository.findByFamilyIdAndUserId(patient.getFamilyId(), userId)
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this patient's metrics."));
        return patient;
    }
}