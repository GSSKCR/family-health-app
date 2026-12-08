package com.familyhealth.documents;

import com.familyhealth.family.FamilyMemberRepository;
import com.familyhealth.family.PatientProfile;
import com.familyhealth.family.PatientProfileRepository;
import com.familyhealth.identity.AppUserDetails;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class DocumentController {

    private final MedicalDocumentRepository documentRepository;
    private final PatientProfileRepository patientRepository;
    private final FamilyMemberRepository memberRepository;
    private final LocalFileStorageService storageService;

    public DocumentController(
            MedicalDocumentRepository documentRepository,
            PatientProfileRepository patientRepository,
            FamilyMemberRepository memberRepository,
            LocalFileStorageService storageService) {
        this.documentRepository = documentRepository;
        this.patientRepository = patientRepository;
        this.memberRepository = memberRepository;
        this.storageService = storageService;
    }

    public record DocumentDto(
            UUID id,
            UUID patientProfileId,
            String title,
            String documentType,
            LocalDate documentDate,
            String doctorName,
            String facilityName,
            String originalFilename,
            String contentType,
            long fileSizeBytes,
            String notes,
            Instant createdAt
    ) {
        public static DocumentDto from(MedicalDocument d) {
            return new DocumentDto(
                    d.getId(),
                    d.getPatientProfileId(),
                    d.getTitle(),
                    d.getDocumentType(),
                    d.getDocumentDate(),
                    d.getDoctorName(),
                    d.getFacilityName(),
                    d.getOriginalFilename(),
                    d.getContentType(),
                    d.getFileSizeBytes(),
                    d.getNotes(),
                    d.getCreatedAt()
            );
        }
    }

    @PostMapping(value = "/patients/{patientId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DocumentDto uploadDocument(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam("documentType") String documentType,
            @RequestParam(value = "documentDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate documentDate,
            @RequestParam(value = "doctorName", required = false) String doctorName,
            @RequestParam(value = "facilityName", required = false) String facilityName,
            @RequestParam(value = "notes", required = false) String notes) {

        PatientProfile patient = assertPatientAccess(currentUser.getUserId(), patientId);

        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Document title is required.");
        }

        String storageKey = storageService.store(patientId, file);

        MedicalDocument doc = new MedicalDocument();
        doc.setFamilyId(patient.getFamilyId());
        doc.setPatientProfileId(patientId);
        doc.setUploadedByUserId(currentUser.getUserId());
        doc.setTitle(title.trim());
        doc.setDocumentType(documentType != null && !documentType.isBlank() ? documentType.trim().toUpperCase() : "OTHER");
        doc.setDocumentDate(documentDate != null ? documentDate : LocalDate.now());
        doc.setDoctorName(doctorName != null && !doctorName.isBlank() ? doctorName.trim() : null);
        doc.setFacilityName(facilityName != null && !facilityName.isBlank() ? facilityName.trim() : null);
        doc.setStorageKey(storageKey);
        doc.setOriginalFilename(file.getOriginalFilename() != null ? file.getOriginalFilename() : "document");
        doc.setContentType(file.getContentType() != null ? file.getContentType() : "application/octet-stream");
        doc.setFileSizeBytes(file.getSize());
        doc.setNotes(notes != null && !notes.isBlank() ? notes.trim() : null);

        return DocumentDto.from(documentRepository.save(doc));
    }

    @GetMapping("/patients/{patientId}/documents")
    public List<DocumentDto> listDocuments(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID patientId,
            @RequestParam(value = "category", required = false) String category) {

        assertPatientAccess(currentUser.getUserId(), patientId);

        List<MedicalDocument> docs = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category))
                ? documentRepository.findByPatientProfileIdAndDocumentTypeOrderByDocumentDateDescCreatedAtDesc(
                patientId, category.trim().toUpperCase())
                : documentRepository.findByPatientProfileIdOrderByDocumentDateDescCreatedAtDesc(patientId);

        return docs.stream().map(DocumentDto::from).collect(Collectors.toList());
    }

    @GetMapping("/documents/{documentId}/file")
    public ResponseEntity<Resource> viewOrDownloadFile(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID documentId) {

        MedicalDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found."));
        assertPatientAccess(currentUser.getUserId(), doc.getPatientProfileId());

        Resource resource = storageService.loadAsResource(doc.getStorageKey());
        String safeFilename = doc.getOriginalFilename().replace("\"", "");

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(doc.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + safeFilename + "\"")
                .body(resource);
    }

    @DeleteMapping("/documents/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteDocument(
            @AuthenticationPrincipal AppUserDetails currentUser,
            @PathVariable UUID documentId) {

        MedicalDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found."));
        assertPatientAccess(currentUser.getUserId(), doc.getPatientProfileId());

        storageService.delete(doc.getStorageKey());
        documentRepository.delete(doc);
    }

    private PatientProfile assertPatientAccess(UUID userId, UUID patientId) {
        PatientProfile patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found."));
        memberRepository.findByFamilyIdAndUserId(patient.getFamilyId(), userId)
                .orElseThrow(() -> new AccessDeniedException("You do not have access to this patient's documents."));
        return patient;
    }
}