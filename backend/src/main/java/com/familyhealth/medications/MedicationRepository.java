package com.familyhealth.medications;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface MedicationRepository extends JpaRepository<Medication, UUID> {
    List<Medication> findByPatientProfileIdOrderByActiveDescCreatedAtDesc(UUID patientProfileId);
}