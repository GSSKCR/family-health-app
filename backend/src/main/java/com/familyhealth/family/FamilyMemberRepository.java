package com.familyhealth.family;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FamilyMemberRepository extends JpaRepository<FamilyMember, UUID> {
    List<FamilyMember> findByUserId(UUID userId);
    Optional<FamilyMember> findByFamilyIdAndUserId(UUID familyId, UUID userId);
}