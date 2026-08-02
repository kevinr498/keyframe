package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"

	"github.com/kevinritz/keyframe/internal/jsbridge"
	"github.com/kevinritz/keyframe/internal/manifest"
	"github.com/kevinritz/keyframe/internal/site"
	"github.com/kevinritz/keyframe/internal/trace"
)

func main() {
	if err := run(os.Args[1:], os.Stdout, os.Stderr); err != nil {
		fmt.Fprintln(os.Stderr, "keyframe:", err)
		os.Exit(1)
	}
}

func run(args []string, stdout io.Writer, stderr io.Writer) error {
	if len(args) == 0 {
		printUsage(stdout)
		return nil
	}

	switch args[0] {
	case "manifest":
		return runManifest(args[1:], stdout)
	case "site":
		return runSite(args[1:], stdout)
	case "trace":
		return runTrace(args[1:], stdout)
	case "js-bridge":
		return runJSBridge(args[1:], stdout)
	case "help", "-h", "--help":
		printUsage(stdout)
		return nil
	default:
		return fmt.Errorf("unknown command %q", args[0])
	}
}

func runSite(args []string, stdout io.Writer) error {
	flags := flag.NewFlagSet("site", flag.ContinueOnError)
	sourceRoot := flags.String("source", "pages", "page source root")
	baseURL := flags.String("base", "", "absolute site base URL")
	if err := flags.Parse(args); err != nil {
		return err
	}

	siteManifest, err := site.Scan(*sourceRoot, *baseURL)
	if err != nil {
		return err
	}

	data, err := siteManifest.JSON()
	if err != nil {
		return err
	}
	_, err = stdout.Write(append(data, '\n'))
	return err
}

func runManifest(args []string, stdout io.Writer) error {
	flags := flag.NewFlagSet("manifest", flag.ContinueOnError)
	project := flags.String("project", "keyframe-app", "project id")
	release := flags.String("release", "dev", "release id")
	sourceRoot := flags.String("source", ".", "source root")
	if err := flags.Parse(args); err != nil {
		return err
	}

	file, err := manifest.Scan(*project, *release, *sourceRoot)
	if err != nil {
		return err
	}

	return json.NewEncoder(stdout).Encode(file)
}

func runTrace(args []string, stdout io.Writer) error {
	flags := flag.NewFlagSet("trace", flag.ContinueOnError)
	input := flags.String("input", "-", "trace batch JSON file, or - for stdin")
	if err := flags.Parse(args); err != nil {
		return err
	}

	var reader io.Reader = os.Stdin
	if *input != "-" {
		file, err := os.Open(*input)
		if err != nil {
			return err
		}
		defer file.Close()
		reader = file
	}

	var batch trace.Batch
	if err := json.NewDecoder(reader).Decode(&batch); err != nil {
		return err
	}
	if err := batch.Validate(); err != nil {
		return err
	}

	_, err := trace.WriteNDJSON(stdout, batch.Events)
	return err
}

func runJSBridge(args []string, stdout io.Writer) error {
	flags := flag.NewFlagSet("js-bridge", flag.ContinueOnError)
	endpoint := flags.String("endpoint", "/rum", "telemetry ingestion endpoint")
	session := flags.String("session", "", "session id")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if *session == "" {
		return errors.New("missing required -session")
	}

	_, err := io.WriteString(stdout, jsbridge.Bootstrap(jsbridge.Options{
		Endpoint:  *endpoint,
		SessionID: *session,
	}))
	return err
}

func printUsage(stdout io.Writer) {
	fmt.Fprint(stdout, `Keyframe

Usage:
  keyframe manifest -project <id> -release <id> -source <dir>
  keyframe site -source <pages-dir> -base <https://example.com>
  keyframe trace -input <batch.json>
  keyframe js-bridge -session <id> [-endpoint /rum]
`)
}
