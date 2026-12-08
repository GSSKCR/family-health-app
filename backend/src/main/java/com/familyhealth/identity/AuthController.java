package com.familyhealth.identity;

import com.familyhealth.family.Family;
import com.familyhealth.family.FamilyMember;
import com.familyhealth.family.FamilyMemberRepository;
import com.familyhealth.family.FamilyRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final FamilyMemberRepository memberRepository;
    private final FamilyRepository familyRepository;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            FamilyMemberRepository memberRepository,
            FamilyRepository familyRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.memberRepository = memberRepository;
        this.familyRepository = familyRepository;
    }

    public record SignupRequest(
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 100) String password
    ) {}

    public record UserSessionResponse(
            UUID id,
            String fullName,
            String email,
            boolean onboardingCompleted,
            UUID familyId,
            String familyName
    ) {}

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSessionResponse signup(@Valid @RequestBody SignupRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email().trim())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        User saved = userRepository.save(user);

        return new UserSessionResponse(saved.getId(), saved.getFullName(), saved.getEmail(), false, null, null);
    }

    @GetMapping("/me")
    public UserSessionResponse me(@AuthenticationPrincipal AppUserDetails currentUser) {
        List<FamilyMember> memberships = memberRepository.findByUserId(currentUser.getUserId());
        if (memberships.isEmpty()) {
            return new UserSessionResponse(
                    currentUser.getUserId(),
                    currentUser.getFullName(),
                    currentUser.getUsername(),
                    false,
                    null,
                    null
            );
        }

        FamilyMember primary = memberships.get(0);
        Family family = familyRepository.findById(primary.getFamilyId()).orElseThrow();
        return new UserSessionResponse(
                currentUser.getUserId(),
                currentUser.getFullName(),
                currentUser.getUsername(),
                true,
                family.getId(),
                family.getName()
        );
    }
}