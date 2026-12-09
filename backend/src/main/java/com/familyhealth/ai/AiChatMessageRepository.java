package com.familyhealth.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AiChatMessageRepository extends JpaRepository<AiChatMessage, UUID> {
    List<AiChatMessage> findTop50ByPatientProfileIdOrderByCreatedAtAsc(UUID patientProfileId);
    void deleteByPatientProfileId(UUID patientProfileId);
}