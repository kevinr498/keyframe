package manifest

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

type File struct {
	ProjectID  string      `json:"project_id"`
	ReleaseID  string      `json:"release_id"`
	Generated  int64       `json:"generated_at"`
	Actions    []Symbol    `json:"actions"`
	Components []Symbol    `json:"components"`
	Sources    []SourceRef `json:"sources"`
}

type Symbol struct {
	ID        string `json:"id"`
	Source    string `json:"source_file"`
	Line      int    `json:"source_line"`
	Component string `json:"component_id,omitempty"`
}

type SourceRef struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
}

var (
	componentPattern = regexp.MustCompile(`component\s*\(\s*["']([^"']+)["']`)
	actionPattern    = regexp.MustCompile(`action\s*\(\s*["']([^"']+)["']`)
)

func Scan(projectID string, releaseID string, root string) (File, error) {
	out := File{
		ProjectID:  projectID,
		ReleaseID:  releaseID,
		Generated:  time.Now().UnixMilli(),
		Actions:    []Symbol{},
		Components: []Symbol{},
		Sources:    []SourceRef{},
	}

	err := filepath.WalkDir(root, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.IsDir() {
			if path == root {
				return nil
			}
			if shouldSkipDir(entry.Name()) {
				return filepath.SkipDir
			}
			return nil
		}
		if !isSourceFile(path) {
			return nil
		}

		relative, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}

		source, err := scanFile(path, filepath.ToSlash(relative))
		if err != nil {
			return err
		}

		out.Sources = append(out.Sources, SourceRef{
			Path:   source.path,
			SHA256: source.hash,
		})
		out.Components = append(out.Components, source.components...)
		out.Actions = append(out.Actions, source.actions...)
		return nil
	})

	return out, err
}

type sourceScan struct {
	path       string
	hash       string
	components []Symbol
	actions    []Symbol
}

func scanFile(path string, relative string) (sourceScan, error) {
	file, err := os.Open(path)
	if err != nil {
		return sourceScan{}, err
	}
	defer file.Close()

	hash := sha256.New()
	scanner := bufio.NewScanner(file)
	lineNumber := 0
	var out sourceScan
	out.path = relative

	for scanner.Scan() {
		lineNumber++
		line := scanner.Text()
		hash.Write([]byte(line))
		hash.Write([]byte{'\n'})

		if match := componentPattern.FindStringSubmatch(line); len(match) == 2 {
			out.components = append(out.components, Symbol{
				ID:     match[1],
				Source: relative,
				Line:   lineNumber,
			})
		}
		if match := actionPattern.FindStringSubmatch(line); len(match) == 2 {
			out.actions = append(out.actions, Symbol{
				ID:     match[1],
				Source: relative,
				Line:   lineNumber,
			})
		}
	}
	if err := scanner.Err(); err != nil {
		return sourceScan{}, err
	}

	out.hash = hex.EncodeToString(hash.Sum(nil))
	return out, nil
}

func shouldSkipDir(name string) bool {
	switch name {
	case ".git", "node_modules", "dist", ".wrangler":
		return true
	default:
		return strings.HasPrefix(name, ".")
	}
}

func isSourceFile(path string) bool {
	switch filepath.Ext(path) {
	case ".js", ".jsx", ".ts", ".tsx":
		return true
	default:
		return false
	}
}
