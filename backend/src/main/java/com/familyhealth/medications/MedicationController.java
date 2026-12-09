package com.familyhealth.medications;

import com.familyhealth.family.FamilyMemberRepository;
import com.familyhealth.family.PatientProfile;
import com.familyhealth.family.PatientProfileRepository;
import com.familyhealth.identity.AppUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class MedicationController {

    private final MedicationRepository medicationRepository;
    private final MedicationLogRepository logRepository;
    private final PatientProfileRepository patientRepository;
    private final FamilyMemberRepository memberRepository;

    public MedicationController(
            MedicationRepository medicationRepository,
            MedicationLogRepository logRepository,
            PatientProfileRepository patientRepository,
            FamilyMemberRepository memberRepository) {
        this.medicationRepository = medicationRepository;
        this.logRepository = logRepository;
        this.patientRepository = patientRepository;
        this.memberRepository = memberRepository;
    }

    public record UpsertMedicationRequest(
            @NotBlank @Size(max = 255) String name,
            @Size(max = 150) String dosage,
            @Size(max = 150) String frequency,
            @Size(max = 150) String scheduleTimes,
            @Size(max = 255) String instructions,
            @Size(max = 255) String prescribedBy,
            LocalDate startDate,
            LocalDate endDate,
            Boolean active,
            String notes
    ) {}

    public record MedicationDto(
            UUID id,
            UUID patientProfileId,
            String name,
            String dosage,
            String frequency,
            String scheduleTimes,
            String instructions,
            String prescribedBy,
            LocalDate startDate,
            LocalDate endDate,
            boolean active,
            String notes,
            int takenTodayCount,
            Instant lastTakenAt
    ) {
        public static MedicationDto from(Medication m, List<MedicationLog> todayLogs) {
            Instant lastTaken = todayLogs.isEmpty() ? null : todayLogs.get(0).getTakenAt();
            return new MedicationDto(
                    m.getId(),
                    m.getPatientProfileId(),
                    m.getName(),
                    m.getDosage(),
                    m.getFrequency(),
                    m.getScheduleTimes(),
                    m.getInstructions(),
                    m.getPrescribedBy(),
                    m.getStartDate(),
                    m.getEndDate(),
                    m.isActive(),
                    m.getNotes(),
                    todayLogs.size(),
                    lastTaken
            );
        }
    }

    @GetMapping("/patients/{patientId}/medications")
    public List<MedicationDto> listMedications(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId) {

        assertPatientAccess(currentUser.getUserId(), patientId);

        List<Medication> medications =
                medicationRepository.findByPatientProfileIdOrderByActiveDescCreatedAtDesc(patientId);

        Map<UUID, List<MedicationLog>> logsByMedId = getTodayLogsByMedication(patientId);

        return medications.stream()
                .map(med -> MedicationDto.from(med, logsByMedId.getOrDefault(med.getId(), List.of())))
                .collect(Collectors.toList());
    }

    @PostMapping("/patients/{patientId}/medications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MedicationDto addMedication(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @Valid @RequestBody UpsertMedicationRequest req) {

        PatientProfile patient = assertPatientAccess(currentUser.getUserId(), patientId);

        Medication med = new Medication();
        med.setFamilyId(patient.getFamilyId());
        med.setPatientProfileId(patientId);
        med.setCreatedByUserId(currentUser.getUserId());
        applyFields(med, req);

        Medication saved = medicationRepository.save(med);
        return MedicationDto.from(saved, List.of());
    }

    @PutMapping("/medications/{medicationId}")
    @Transactional
    public MedicationDto updateMedication(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID medicationId,
            @Valid @RequestBody UpsertMedicationRequest req) {

        Medication med = medicationRepository.findById(medicationId)
                .orElseThrow(() -> new IllegalArgumentException("Medication not found."));
        assertPatientAccess(currentUser.getUserId(), med.getPatientProfileId());

        applyFields(med, req);
        med.touch();
        Medication updated = medicationRepository.save(med);

        List<MedicationLog> todayLogs = getTodayLogsByMedication(med.getPatientProfileId())
                .getOrDefault(med.getId(), List.of());
        return MedicationDto.from(updated, todayLogs);
    }

    @PatchMapping("/medications/{medicationId}/toggle-active")
    @Transactional
    public MedicationDto toggleActive(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID medicationId) {

        Medication med = medicationRepository.findById(medicationId)
                .orElseThrow(() -> new IllegalArgumentException("Medication not found."));
        assertPatientAccess(currentUser.getUserId(), med.getPatientProfileId());

        med.setActive(!med.isActive());
        med.touch();
        Medication updated = medicationRepository.save(med);

        List<MedicationLog> todayLogs = getTodayLogsByMedication(med.getPatientProfileId())
                .getOrDefault(med.getId(), List.of());
        return MedicationDto.from(updated, todayLogs);
    }

    @PostMapping("/medications/{medicationId}/log-dose")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MedicationDto logDoseTaken(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID medicationId) {

        Medication med = medicationRepository.findById(medicationId)
                .orElseThrow(() -> new IllegalArgumentException("Medication not found."));
        assertPatientAccess(currentUser.getUserId(), med.getPatientProfileId());

        MedicationLog log = new MedicationLog();
        log.setMedicationId(med.getId());
        log.setPatientProfileId(med.getPatientProfileId());
        log.setLoggedByUserId(currentUser.getUserId());
        log.setTakenAt(Instant.now());
        log.setStatus("TAKEN");
        logRepository.save(log);

        List<MedicationLog> todayLogs = getTodayLogsByMedication(med.getPatientProfileId())
                .getOrDefault(med.getId(), List.of());
        return MedicationDto.from(med, todayLogs);
    }

    @DeleteMapping("/medications/{medicationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMedication(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID medicationId) {

        Medication med = medicationRepository.findById(medicationId)
                .orElseThrow(() -> new IllegalArgumentException("Medication not found."));
        assertPatientAccess(currentUser.getUserId(), med.getPatientProfileId());

        logRepository.deleteByMedicationId(medicationId);
        medicationRepository.delete(med);
    }

    private void applyFields(Medication med, UpsertMedicationRequest req) {
        med.setName(req.name().trim());
        med.setDosage(clean(req.dosage()));
        med.setFrequency(clean(req.frequency()));
        med.setScheduleTimes(clean(req.scheduleTimes()));
        med.setInstructions(clean(req.instructions()));
        med.setPrescribedBy(clean(req.prescribedBy()));
        med.setStartDate(req.startDate());
        med.setEndDate(req.endDate());
        if (req.active() != null) {
            med.setActive(req.active());
        }
        med.setNotes(clean(req.notes()));
    }

    private String clean(String value) {
        return (value != null && !value.isBlank()) ? value.trim() : null;
    }

    private Map<UUID, List<MedicationLog>> getTodayLogsByMedication(UUID patientId) {
        ZoneId zone = ZoneId.systemDefault();
        LocalDate today = LocalDate.now(zone);
        Instant startOfDay = today.atStartOfDay(zone).toInstant();
        Instant endOfDay = today.plusDays(1).atStartOfDay(zone).toInstant();

        return logRepository
                .findByPatientProfileIdAndTakenAtBetweenOrderByTakenAtDesc(patientId, startOfDay, endOfDay)
                .stream()
                .collect(Collectors.groupingBy(MedicationLog::getMedicationId));
    }

    private PatientProfile assertPatientAccess(UUID userId, UUID patientId) {
        PatientProfile patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found."));
        memberRepository.findByFamilyIdAndUserId(patient.getFamilyId(), userId)
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this patient's medications."));
        return patient;
    }
}