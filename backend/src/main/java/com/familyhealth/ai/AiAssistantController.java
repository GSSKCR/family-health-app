package com.familyhealth.ai;

import com.familyhealth.family.FamilyMemberRepository;
import com.familyhealth.family.PatientProfile;
import com.familyhealth.family.PatientProfileRepository;
import com.familyhealth.identity.AppUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class AiAssistantController {

    private final ChatClient chatClient;
    private final AiChatMessageRepository messageRepository;
    private final PatientProfileRepository patientRepository;
    private final FamilyMemberRepository memberRepository;
    private final PatientHealthContextService contextService;

    public AiAssistantController(
            ChatClient.Builder chatClientBuilder,
            AiChatMessageRepository messageRepository,
            PatientProfileRepository patientRepository,
            FamilyMemberRepository memberRepository,
            PatientHealthContextService contextService) {
        this.chatClient = chatClientBuilder.build();
        this.messageRepository = messageRepository;
        this.patientRepository = patientRepository;
        this.memberRepository = memberRepository;
        this.contextService = contextService;
    }

    public record ChatRequest(
            @NotBlank @Size(max = 2000) String message
    ) {}

    public record ChatMessageDto(
            UUID id,
            UUID patientProfileId,
            String role,
            String content,
            Instant createdAt
    ) {
        public static ChatMessageDto from(AiChatMessage m) {
            return new ChatMessageDto(
                    m.getId(),
                    m.getPatientProfileId(),
                    m.getRole(),
                    m.getContent(),
                    m.getCreatedAt()
            );
        }
    }

    public record ChatExchangeResponse(
            ChatMessageDto userMessage,
            ChatMessageDto assistantMessage
    ) {}

    @GetMapping("/patients/{patientId}/ai/messages")
    public List<ChatMessageDto> listMessages(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId) {

        assertPatientAccess(currentUser.getUserId(), patientId);

        return messageRepository.findTop50ByPatientProfileIdOrderByCreatedAtAsc(patientId).stream()
                .map(ChatMessageDto::from)
                .collect(Collectors.toList());
    }

    @PostMapping("/patients/{patientId}/ai/chat")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ChatExchangeResponse sendMessage(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @Valid @RequestBody ChatRequest req) {

        PatientProfile patient = assertPatientAccess(currentUser.getUserId(), patientId);
        return executeAiTurn(currentUser.getUserId(), patient, req.message().trim(), req.message().trim());
    }

    @PostMapping("/patients/{patientId}/ai/visit-summary")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ChatExchangeResponse generateVisitSummary(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId) {

        PatientProfile patient = assertPatientAccess(currentUser.getUserId(), patientId);

        String displayPrompt = "Prepare a Doctor Visit Summary for " + patient.getFullName();
        String aiPrompt = """
                Prepare a concise, well-structured Doctor Visit Preparation Summary for this patient based on their profile, active medications, recent vitals, and uploaded documents.
                Include these four sections:
                1. **Patient Snapshot & Known Conditions**
                2. **Current Medications & Timing**
                3. **Recent Vitals & Trends to Highlight**
                4. **Suggested Questions to Ask the Doctor**
                """;

        return executeAiTurn(currentUser.getUserId(), patient, displayPrompt, aiPrompt);
    }

    @DeleteMapping("/patients/{patientId}/ai/messages")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void clearChatHistory(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId) {

        assertPatientAccess(currentUser.getUserId(), patientId);
        messageRepository.deleteByPatientProfileId(patientId);
    }

    private ChatExchangeResponse executeAiTurn(
            UUID userId,
            PatientProfile patient,
            String storedUserMessage,
            String promptForModel) {

        String systemPrompt = contextService.buildSystemPrompt(patient);

        String replyText;
        try {
            replyText = chatClient.prompt()
                    .system(systemPrompt)
                    .user(promptForModel)
                    .call()
                    .content();
        } catch (Exception ex) {
            ex.printStackTrace();
            String rootReason = (ex.getCause() != null && ex.getCause().getMessage() != null)
                    ? ex.getCause().getMessage()
                    : ex.getMessage();
            throw new IllegalArgumentException("Gemini AI error: " + rootReason);
        }

        if (replyText == null || replyText.isBlank()) {
            replyText = "I could not generate a response right now. Please try rephrasing your question.";
        }

        AiChatMessage userMsg = new AiChatMessage();
        userMsg.setFamilyId(patient.getFamilyId());
        userMsg.setPatientProfileId(patient.getId());
        userMsg.setUserId(userId);
        userMsg.setRole("USER");
        userMsg.setContent(storedUserMessage);
        AiChatMessage savedUser = messageRepository.save(userMsg);

        AiChatMessage aiMsg = new AiChatMessage();
        aiMsg.setFamilyId(patient.getFamilyId());
        aiMsg.setPatientProfileId(patient.getId());
        aiMsg.setUserId(userId);
        aiMsg.setRole("ASSISTANT");
        aiMsg.setContent(replyText.trim());
        AiChatMessage savedAi = messageRepository.save(aiMsg);

        return new ChatExchangeResponse(
                ChatMessageDto.from(savedUser),
                ChatMessageDto.from(savedAi)
        );
    }

    private PatientProfile assertPatientAccess(UUID userId, UUID patientId) {
        PatientProfile patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found."));
        memberRepository.findByFamilyIdAndUserId(patient.getFamilyId(), userId)
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this patient's AI assistant."));
        return patient;
    }
}