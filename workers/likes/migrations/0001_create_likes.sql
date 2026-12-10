CREATE TABLE likes (
    page_id TEXT NOT NULL,
    visitor_id TEXT NOT NULL,
    PRIMARY KEY (page_id, visitor_id)
) STRICT, WITHOUT ROWID;
