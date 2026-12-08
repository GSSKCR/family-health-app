package com.familyhealth.family;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "member_patient_permissions")
public class MemberPatientPermission {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "family_member_id", nullable = false)
    private UUID familyMemberId;

    @Column(name = "patient_profile_id", nullable = false)
    private UUID patientProfileId;

    @Column(name = "access_level", nullable = false)
    private String accessLevel;

    @Column(name = "can_manage_meds", nullable = false)
    private boolean canManageMeds;

    @Column(name = "can_use_ai", nullable = false)
    private boolean canUseAi;

    @Column(name = "granted_at", nullable = false, updatable = false)
    private Instant grantedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getFamilyMemberId() { return familyMemberId; }
    public void setFamilyMemberId(UUID familyMemberId) { this.familyMemberId = familyMemberId; }
    public UUID getPatientProfileId() { return patientProfileId; }
    public void setPatientProfileId(UUID patientProfileId) { this.patientProfileId = patientProfileId; }
    public String getAccessLevel() { return accessLevel; }
    public void setAccessLevel(String accessLevel) { this.accessLevel = accessLevel; }
    public boolean isCanManageMeds() { return canManageMeds; }
    public void setCanManageMeds(boolean canManageMeds) { this.canManageMeds = canManageMeds; }
    public boolean isCanUseAi() { return canUseAi; }
    public void setCanUseAi(boolean canUseAi) { this.canUseAi = canUseAi; }
}