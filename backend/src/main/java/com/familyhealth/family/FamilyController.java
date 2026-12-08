package com.familyhealth.family;

import com.familyhealth.identity.AppUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class FamilyController {

    private final FamilyRepository familyRepository;
    private final FamilyMemberRepository memberRepository;
    private final PatientProfileRepository patientRepository;
    private final MemberPatientPermissionRepository permissionRepository;

    public FamilyController(
            FamilyRepository familyRepository,
            FamilyMemberRepository memberRepository,
            PatientProfileRepository patientRepository,
            MemberPatientPermissionRepository permissionRepository) {
        this.familyRepository = familyRepository;
        this.memberRepository = memberRepository;
        this.patientRepository = patientRepository;
        this.permissionRepository = permissionRepository;
    }

    public record OnboardingRequest(
            @NotBlank @Size(max = 150) String familyName,
            LocalDate dateOfBirth,
            String gender,
            String bloodGroup,
            BigDecimal heightCm,
            BigDecimal weightKg,
            List<String> allergies,
            List<String> chronicConditions,
            EmergencyContact emergencyContact,
            String medicalNotes
    ) {}

    public record UpsertPatientRequest(
            @NotBlank @Size(max = 150) String fullName,
            LocalDate dateOfBirth,
            String gender,
            String bloodGroup,
            BigDecimal heightCm,
            BigDecimal weightKg,
            List<String> allergies,
            List<String> chronicConditions,
            EmergencyContact emergencyContact,
            String medicalNotes
    ) {}

    public record PatientProfileDto(
            UUID id,
            UUID familyId,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String bloodGroup,
            BigDecimal heightCm,
            BigDecimal weightKg,
            List<String> allergies,
            List<String> chronicConditions,
            EmergencyContact emergencyContact,
            String medicalNotes
    ) {
        public static PatientProfileDto from(PatientProfile p) {
            return new PatientProfileDto(
                    p.getId(), p.getFamilyId(), p.getFullName(), p.getDateOfBirth(),
                    p.getGender(), p.getBloodGroup(), p.getHeightCm(), p.getWeightKg(),
                    p.getAllergies(), p.getChronicConditions(), p.getEmergencyContact(),
                    p.getMedicalNotes()
            );
        }
    }

    public record OnboardingResponse(UUID familyId, String familyName, PatientProfileDto selfProfile) {}

    @PostMapping("/onboarding")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public OnboardingResponse completeRegistration(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @Valid @RequestBody OnboardingRequest req) {

        if (!memberRepository.findByUserId(currentUser.getUserId()).isEmpty()) {
            throw new IllegalArgumentException("Registration is already completed for this account.");
        }

        Family family = new Family();
        family.setName(req.familyName().trim());
        family.setOwnerUserId(currentUser.getUserId());
        Family savedFamily = familyRepository.save(family);

        FamilyMember ownerMember = new FamilyMember();
        ownerMember.setFamilyId(savedFamily.getId());
        ownerMember.setUserId(currentUser.getUserId());
        ownerMember.setFamilyRole("OWNER");
        ownerMember.setRelationshipLabel("Self");
        FamilyMember savedMember = memberRepository.save(ownerMember);

        PatientProfile selfProfile = new PatientProfile();
        selfProfile.setFamilyId(savedFamily.getId());
        selfProfile.setLinkedUserId(currentUser.getUserId());
        selfProfile.setFullName(currentUser.getFullName());
        selfProfile.setDateOfBirth(req.dateOfBirth());
        selfProfile.setGender(req.gender());
        selfProfile.setBloodGroup(req.bloodGroup());
        selfProfile.setHeightCm(req.heightCm());
        selfProfile.setWeightKg(req.weightKg());
        selfProfile.setAllergies(req.allergies());
        selfProfile.setChronicConditions(req.chronicConditions());
        selfProfile.setEmergencyContact(req.emergencyContact());
        selfProfile.setMedicalNotes(req.medicalNotes());
        PatientProfile savedProfile = patientRepository.save(selfProfile);

        grantAdminAccess(savedMember.getId(), savedProfile.getId());

        return new OnboardingResponse(savedFamily.getId(), savedFamily.getName(), PatientProfileDto.from(savedProfile));
    }

    @GetMapping("/families/{familyId}/patients")
    public List<PatientProfileDto> listPatients(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID familyId) {
        memberRepository.findByFamilyIdAndUserId(familyId, currentUser.getUserId())
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this family."));

        return patientRepository.findByFamilyIdOrderByCreatedAtAsc(familyId).stream()
                .map(PatientProfileDto::from)
                .collect(Collectors.toList());
    }

    @PostMapping("/families/{familyId}/patients")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PatientProfileDto addFamilyMemberProfile(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID familyId,
            @Valid @RequestBody UpsertPatientRequest req) {
        FamilyMember member = memberRepository.findByFamilyIdAndUserId(familyId, currentUser.getUserId())
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this family."));

        PatientProfile profile = new PatientProfile();
        profile.setFamilyId(familyId);
        applyProfileFields(profile, req);
        PatientProfile saved = patientRepository.save(profile);

        grantAdminAccess(member.getId(), saved.getId());
        return PatientProfileDto.from(saved);
    }

    @PutMapping("/patients/{patientId}")
    @Transactional
    public PatientProfileDto updatePatientProfile(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @Valid @RequestBody UpsertPatientRequest req) {
        PatientProfile profile = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found."));

        memberRepository.findByFamilyIdAndUserId(profile.getFamilyId(), currentUser.getUserId())
                .orElseThrow(() -> new AccessDeniedException("You do not have access to edit this profile."));

        applyProfileFields(profile, req);
        profile.touch();
        PatientProfile updated = patientRepository.save(profile);

        return PatientProfileDto.from(updated);
    }

    private void applyProfileFields(PatientProfile profile, UpsertPatientRequest req) {
        profile.setFullName(req.fullName().trim());
        profile.setDateOfBirth(req.dateOfBirth());
        profile.setGender(req.gender());
        profile.setBloodGroup(req.bloodGroup());
        profile.setHeightCm(req.heightCm());
        profile.setWeightKg(req.weightKg());
        profile.setAllergies(req.allergies());
        profile.setChronicConditions(req.chronicConditions());
        profile.setEmergencyContact(req.emergencyContact());
        profile.setMedicalNotes(req.medicalNotes());
    }

    private void grantAdminAccess(UUID familyMemberId, UUID patientProfileId) {
        MemberPatientPermission perm = new MemberPatientPermission();
        perm.setFamilyMemberId(familyMemberId);
        perm.setPatientProfileId(patientProfileId);
        perm.setAccessLevel("ADMIN");
        perm.setCanManageMeds(true);
        perm.setCanUseAi(true);
        permissionRepository.save(perm);
    }
}