ALTER TABLE medical_documents
    ADD COLUMN IF NOT EXISTS family_id UUID,
    ADD COLUMN IF NOT EXISTS doctor_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS facility_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS storage_key VARCHAR(500),
    ADD COLUMN IF NOT EXISTS original_filename VARCHAR(255),
    ADD COLUMN IF NOT EXISTS content_type VARCHAR(150),
    ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT DEFAULT 0,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS extraction_status VARCHAR(30) DEFAULT 'PENDING',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

DO $$
DECLARE
    col_name TEXT;
BEGIN
    FOR col_name IN
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'medical_documents'
          AND is_nullable = 'NO'
          AND column_name NOT IN (
              'id', 'patient_profile_id', 'uploaded_by_user_id',
              'title', 'document_type', 'storage_key',
              'original_filename', 'content_type', 'file_size_bytes', 'created_at'
          )
    LOOP
        EXECUTE format('ALTER TABLE medical_documents ALTER COLUMN %I DROP NOT NULL', col_name);
    END LOOP;
END $$;