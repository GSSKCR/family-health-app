package com.familyhealth.family;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface PatientProfileRepository extends JpaRepository<PatientProfile, UUID> {
    List<PatientProfile> findByFamilyIdOrderByCreatedAtAsc(UUID familyId);
}