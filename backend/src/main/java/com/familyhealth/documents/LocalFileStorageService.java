package com.familyhealth.documents;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class LocalFileStorageService {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp"
    );

    private final Path rootLocation;

    public LocalFileStorageService(@Value("${app.storage.local-dir:./local-storage}") String storageDir) {
        this.rootLocation = Paths.get(storageDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
        } catch (IOException e) {
            throw new IllegalStateException("Could not initialize local storage folder: " + this.rootLocation, e);
        }
    }

    public String store(UUID patientId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select a file to upload.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Only PDF, JPG, PNG, or WEBP files are supported.");
        }

        String extension = getExtension(file.getOriginalFilename(), contentType);
        String storageKey = patientId + "/" + UUID.randomUUID() + extension;
        Path targetPath = rootLocation.resolve(storageKey).normalize();

        if (!targetPath.startsWith(rootLocation)) {
            throw new IllegalArgumentException("Invalid file storage path.");
        }

        try {
            Files.createDirectories(targetPath.getParent());
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
            return storageKey;
        } catch (IOException e) {
            throw new IllegalStateException("Failed to store file on disk.", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        try {
            Path filePath = rootLocation.resolve(storageKey).normalize();
            if (!filePath.startsWith(rootLocation)) {
                throw new IllegalArgumentException("Invalid file path.");
            }
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new IllegalArgumentException("Document file was not found in storage.");
            }
            return resource;
        } catch (MalformedURLException e) {
            throw new IllegalArgumentException("Invalid file path.", e);
        }
    }

    public void delete(String storageKey) {
        try {
            Path filePath = rootLocation.resolve(storageKey).normalize();
            if (filePath.startsWith(rootLocation)) {
                Files.deleteIfExists(filePath);
            }
        } catch (IOException ignored) {
        }
    }

    private String getExtension(String originalFilename, String contentType) {
        if (originalFilename != null && originalFilename.contains(".")) {
            String ext = originalFilename.substring(originalFilename.lastIndexOf('.')).toLowerCase();
            if (ext.matches("\\.(pdf|jpg|jpeg|png|webp)")) {
                return ext;
            }
        }
        if ("application/pdf".equals(contentType)) return ".pdf";
        if ("image/png".equals(contentType)) return ".png";
        if ("image/webp".equals(contentType)) return ".webp";
        return ".jpg";
    }
}