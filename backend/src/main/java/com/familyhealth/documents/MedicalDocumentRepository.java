package com.familyhealth.documents;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface MedicalDocumentRepository extends JpaRepository<MedicalDocument, UUID> {
    List<MedicalDocument> findByPatientProfileIdOrderByDocumentDateDescCreatedAtDesc(UUID patientProfileId);
    List<MedicalDocument> findByPatientProfileIdAndDocumentTypeOrderByDocumentDateDescCreatedAtDesc(UUID patientProfileId, String documentType);
}