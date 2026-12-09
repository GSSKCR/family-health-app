package com.familyhealth.medications;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface MedicationLogRepository extends JpaRepository<MedicationLog, UUID> {
    List<MedicationLog> findByPatientProfileIdAndTakenAtBetweenOrderByTakenAtDesc(
            UUID patientProfileId, Instant start, Instant end);
    void deleteByMedicationId(UUID medicationId);
}