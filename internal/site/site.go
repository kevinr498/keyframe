package site

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type Manifest struct {
	BaseURL string `json:"base_url,omitempty"`
	Pages   []Page `json:"pages"`
}

type Page struct {
	Source string `json:"source"`
	Route  string `json:"route"`
	SEO    SEO    `json:"seo"`
	Head   string `json:"head"`
}

type SEO struct {
	Title       string            `json:"title"`
	Description string            `json:"description"`
	Canonical   string            `json:"canonical,omitempty"`
	Robots      string            `json:"robots,omitempty"`
	Image       string            `json:"image,omitempty"`
	Locale      string            `json:"locale,omitempty"`
	Alternates  map[string]string `json:"alternates,omitempty"`
}

type ValidationError struct {
	Source string
	Issues []string
}

func (e ValidationError) Error() string {
	return fmt.Sprintf("%s: %s", e.Source, strings.Join(e.Issues, "; "))
}

func Scan(root string, baseURL string) (Manifest, error) {
	manifest := Manifest{
		BaseURL: baseURL,
		Pages:   []Page{},
	}

	err := filepath.WalkDir(root, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.IsDir() {
			if path == root {
				return nil
			}
			if strings.HasPrefix(entry.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}
		if !isPageFile(path) {
			return nil
		}

		page, err := LoadPage(root, path, baseURL)
		if err != nil {
			return err
		}
		manifest.Pages = append(manifest.Pages, page)
		return nil
	})
	if err != nil {
		return Manifest{}, err
	}

	sort.Slice(manifest.Pages, func(i int, j int) bool {
		return manifest.Pages[i].Route < manifest.Pages[j].Route
	})
	return manifest, nil
}

func LoadPage(root string, path string, baseURL string) (Page, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return Page{}, err
	}

	values, err := parseFrontmatter(data)
	if err != nil {
		return Page{}, fmt.Errorf("%s: %w", path, err)
	}

	relative, err := filepath.Rel(root, path)
	if err != nil {
		return Page{}, err
	}
	relative = filepath.ToSlash(relative)

	seo := SEO{
		Title:       values["title"],
		Description: values["description"],
		Canonical:   values["canonical"],
		Robots:      values["robots"],
		Image:       values["image"],
		Locale:      values["locale"],
	}

	route := values["route"]
	if route == "" {
		route = RouteFromPath(relative)
	}
	if seo.Canonical == "" && baseURL != "" {
		seo.Canonical = strings.TrimRight(baseURL, "/") + route
	}
	if seo.Robots == "" {
		seo.Robots = "index,follow"
	}

	page := Page{
		Source: relative,
		Route:  route,
		SEO:    seo,
	}

	if err := Validate(page); err != nil {
		return Page{}, err
	}
	page.Head = RenderHead(page.SEO)
	return page, nil
}

func RouteFromPath(path string) string {
	withoutExt := strings.TrimSuffix(path, filepath.Ext(path))
	withoutIndex := strings.TrimSuffix(withoutExt, "/index")
	if withoutIndex == "index" {
		return "/"
	}
	return "/" + strings.TrimPrefix(withoutIndex, "/")
}

func Validate(page Page) error {
	var issues []string
	if page.Route == "" || !strings.HasPrefix(page.Route, "/") {
		issues = append(issues, "route must start with /")
	}
	if page.SEO.Title == "" {
		issues = append(issues, "title is required")
	}
	if len(page.SEO.Title) > 70 {
		issues = append(issues, "title should be 70 characters or less")
	}
	if page.SEO.Description == "" {
		issues = append(issues, "description is required")
	}
	if len(page.SEO.Description) > 170 {
		issues = append(issues, "description should be 170 characters or less")
	}
	if page.SEO.Canonical != "" {
		parsed, err := url.Parse(page.SEO.Canonical)
		if err != nil || parsed.Scheme == "" || parsed.Host == "" {
			issues = append(issues, "canonical must be an absolute URL")
		}
	}
	if len(issues) > 0 {
		return ValidationError{Source: page.Source, Issues: issues}
	}
	return nil
}

func RenderHead(seo SEO) string {
	var builder strings.Builder
	writeMeta := func(markup string) {
		builder.WriteString(markup)
		builder.WriteByte('\n')
	}

	writeMeta(`<title>` + html.EscapeString(seo.Title) + `</title>`)
	writeMeta(`<meta name="description" content="` + html.EscapeString(seo.Description) + `">`)
	writeMeta(`<meta name="robots" content="` + html.EscapeString(seo.Robots) + `">`)
	if seo.Canonical != "" {
		writeMeta(`<link rel="canonical" href="` + html.EscapeString(seo.Canonical) + `">`)
	}
	writeMeta(`<meta property="og:title" content="` + html.EscapeString(seo.Title) + `">`)
	writeMeta(`<meta property="og:description" content="` + html.EscapeString(seo.Description) + `">`)
	if seo.Image != "" {
		writeMeta(`<meta property="og:image" content="` + html.EscapeString(seo.Image) + `">`)
		writeMeta(`<meta name="twitter:card" content="summary_large_image">`)
	} else {
		writeMeta(`<meta name="twitter:card" content="summary">`)
	}
	if seo.Locale != "" {
		writeMeta(`<meta property="og:locale" content="` + html.EscapeString(seo.Locale) + `">`)
	}

	return strings.TrimSpace(builder.String())
}

func (m Manifest) JSON() ([]byte, error) {
	return json.MarshalIndent(m, "", "  ")
}

func parseFrontmatter(data []byte) (map[string]string, error) {
	scanner := bufio.NewScanner(bytes.NewReader(data))
	if !scanner.Scan() || strings.TrimSpace(scanner.Text()) != "---" {
		return nil, errors.New("missing frontmatter block")
	}

	values := map[string]string{}
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "---" {
			return values, nil
		}
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, ":")
		if !ok {
			return nil, fmt.Errorf("invalid frontmatter line %q", line)
		}
		values[strings.TrimSpace(key)] = trimValue(value)
	}
	if err := scanner.Err(); err != nil {
		return nil, err
	}
	return nil, errors.New("unterminated frontmatter block")
}

func trimValue(value string) string {
	value = strings.TrimSpace(value)
	value = strings.Trim(value, `"`)
	value = strings.Trim(value, `'`)
	return value
}

func isPageFile(path string) bool {
	switch filepath.Ext(path) {
	case ".md", ".mdx", ".html":
		return true
	default:
		return false
	}
}
