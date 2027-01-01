import type { SuprsonicResult } from "./index.js";
export interface GeneratedMethods {
    /** Live Google web, News, Scholar, Shopping, and Maps search (SERP or cited AI synthesis). Cost: 2 credits. */
    search(query: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Scrape any webpage (including JavaScript and anti-bot pages) into clean LLM-ready Markdown or HTML. Cost: 2 credits. */
    scrape(url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Find and enrich professional profiles. Cost: 3 credits. */
    profiles(opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Find professional email addresses. Cost: 2 credits. */
    emails(first_name: string, last_name: string, domain: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Find a person's direct phone numbers. Cost: 29 credits. */
    phones(opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Generate studio-quality images, product visuals, hero art, and illustrations from text prompts. Cost: 1 credits. */
    generateImage(prompt: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Generate lifelike spoken voiceovers and narration (text-to-speech MP3 or linear16 PCM). Cost: 2 credits. */
    tts(text: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Transcribe audio, or a video from its link, to text with a time for every word. Cost: 2 credits for the first 10 minutes of sound, then 1 per 2 minutes. */
    stt(opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Generate sound effects and short music tracks from text prompts (NOT speech: use tts for spoken voice). Cost: 4 credits. */
    generateSound(prompt: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Send SMS or WhatsApp messages. Default channel is SMS (reliable delivery). WhatsApp goes only to a number linked to your own account. Cost: 1 credits. */
    sendMessage(to: string, message: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Extract structured data from URLs or content. Cost: 3 credits. */
    documents(extraction_prompt: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Enrich company data by domain. Cost: 3 credits. */
    companies(domain: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Verify email deliverability in real time (MX, SMTP mailbox check, disposable and catch-all detection). Cost: 1 credits. */
    verifyEmail(email: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Check whether a phone number is valid and in service, its line type and carrier. Cost: 3 credits. */
    verifyPhone(number: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Transcribe audio, a video file or a video from its link, with speaker diarization and timestamps. Cost: 3 credits for the first 10 minutes of sound, then 1 per 2 minutes. */
    transcribe(audio_url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Extract structured data from invoices and receipts. Cost: 3 credits. */
    parseInvoice(document_url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Generate SRT/VTT subtitles from audio, a video file or a video's link. Cost: 2 credits for the first 10 minutes of sound, then 1 per 2 minutes. */
    generateSubtitles(audio_url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Convert documents, web pages, spreadsheets and images between formats. Cost: 2 credits. */
    convertFile(file_url: string, source_format: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Remove the background from any image, at the image's own size or a smaller one you choose. Returns a transparent PNG. Cost: 2 credits. */
    removeBackground(image_url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Capture a rendered screenshot of any webpage. Cost: 1 credits. */
    screenshot(url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Execute code in a secure sandbox with pre-configured environments. Cost: 2 credits. */
    executeCode(code: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Get comprehensive domain intelligence: WHOIS, DNS, SSL, tech stack, email security, hosting. Cost: 2 credits. */
    siteIntel(domain: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Multi-step live web research: search, scrape, enrich entities, and synthesize into a cited report. Cost: 10 credits. */
    research(query: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Get one video's details, formats and captions (YouTube, TikTok), or the videos of a whole channel, playlist or account. Cost: 1 credits. */
    videoInfo(url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Download video from any URL and return a temporary download link. Cost: 3 credits. */
    videoDownload(opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Watch a video from its link and answer a question about it: time-stamped pictures of what is shown and a time-stamped transcript of what is said. Cost: 5 credits. */
    videoWatch(url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Break down a TikTok, Instagram Reels, YouTube or Facebook video ad into its hook, script, transcript, pacing and scene-by-scene storyboard. Cost: 8 credits. */
    adBreakdown(url: string, opts?: Record<string, unknown>): Promise<SuprsonicResult>;
    /** Find domain names and the extensions that fit a business. Cost: 5 credits. */
    domains(opts?: Record<string, unknown>): Promise<SuprsonicResult>;
}
/** Generated method implementations. Call this inside the Suprsonic constructor. */
export declare function bindGeneratedMethods(client: {
    run(capability: string, params?: Record<string, unknown>): Promise<SuprsonicResult>;
}): GeneratedMethods;
