CREATE TABLE choice_sessions (
 id TEXT PRIMARY KEY,
 request_data TEXT NOT NULL CHECK(json_valid(request_data)),
 result_data TEXT CHECK(result_data IS NULL OR json_valid(result_data)),
 scan_data TEXT CHECK(scan_data IS NULL OR json_valid(scan_data)),
 status TEXT NOT NULL CHECK(status IN ('pending','ready','failed')),
 search_text TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE choice_saved_wines (
 session_id TEXT NOT NULL REFERENCES choice_sessions(id),
 pick_id TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(session_id,pick_id)
);
--> statement-breakpoint
CREATE INDEX choice_sessions_date ON choice_sessions(created_at);
--> statement-breakpoint
-- Retain earlier chooser recommendations without inventing missing menus, prices or venue names.
INSERT INTO choice_sessions(id,request_data,result_data,status,search_text,created_at)
SELECT 'legacy-'||p.source_ref,
 json_object('mode',NULL,'meal',MAX(p.meal),'place',NULL),
 json_object('status','ready','summary','Earlier recommendations. The original menu, prices and full response were not retained.','picks',json((SELECT json_group_array(json_object('id',r.id,'recommendationId',r.id,'wineId',r.wine_id,'name',json_extract(r.wine_data,'$.name'),'producer',json_extract(r.wine_data,'$.producer'),'vintage',json_extract(r.wine_data,'$.vintage'),'grape',json_extract(r.wine_data,'$.grape'),'type',json_extract(r.wine_data,'$.type'),'region',COALESCE(json_extract(r.wine_data,'$.region'),''),'photo',json_extract(r.wine_data,'$.photo'),'tasteReason',r.reason)) FROM recommendation_picks r WHERE r.source='chooser' AND r.source_ref=p.source_ref)),'legacy',1),
 'ready',GROUP_CONCAT(p.wine_data||' '||p.meal||' '||p.reason,' '),MIN(p.created_at)
FROM recommendation_picks p WHERE p.source='chooser' GROUP BY p.source_ref ORDER BY MIN(p.created_at),MIN(p.rowid);
