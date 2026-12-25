package com.sudu.filemanager.util;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class HtmlPlainTextExtractor {

    private static final Pattern BLOCK_HTML_PATTERN = Pattern.compile(
        "(?:</(?:p|h[1-6]|ul|ol|li|blockquote|div)>|<(?:p|h[1-6]|ul|ol|li|blockquote|div|br)(?:\\s[^>]*)?/?>)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern BR_PATTERN = Pattern.compile("<br(?:\\s[^>]*)?/?>", Pattern.CASE_INSENSITIVE);
    private static final Pattern BLOCK_SEPARATOR_PATTERN = Pattern.compile(
        "</(?:p|div|h[1-6]|li|blockquote)>|<(?:ul|ol)(?:\\s[^>]*)?>",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ANY_TAG_PATTERN = Pattern.compile("<[^>]*>");
    private static final Pattern NAMED_ENTITY_PATTERN = Pattern.compile(
        "&(nbsp|lt|gt|quot|apos);",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DECIMAL_ENTITY_PATTERN = Pattern.compile("&#(\\d+);");
    private static final Pattern HEX_ENTITY_PATTERN = Pattern.compile("&#x([0-9a-f]+);", Pattern.CASE_INSENSITIVE);
    private static final Pattern AMP_ENTITY_PATTERN = Pattern.compile("&amp;", Pattern.CASE_INSENSITIVE);
    private static final Pattern MULTI_SPACE_PATTERN = Pattern.compile("\\s+");

    private static final Map<String, String> NAMED_ENTITIES = Map.of(
        "nbsp", " ",
        "lt", "<",
        "gt", ">",
        "quot", "\"",
        "apos", "'"
    );

    private HtmlPlainTextExtractor() {
    }

    public static String extract(String rawContent) {
        if (rawContent == null || rawContent.isEmpty()) {
            return "";
        }
        String normalized = rawContent.replace("\r\n", "\n");
        if (!BLOCK_HTML_PATTERN.matcher(normalized).find()) {
            return normalizeWhitespace(normalized);
        }

        String withBreaks = BR_PATTERN.matcher(normalized).replaceAll(" ");
        String separatedBlocks = BLOCK_SEPARATOR_PATTERN.matcher(withBreaks).replaceAll(" ");
        String withoutTags = ANY_TAG_PATTERN.matcher(separatedBlocks).replaceAll("");
        String decoded = decodeEntities(withoutTags);
        return normalizeWhitespace(decoded);
    }

    private static String normalizeWhitespace(String input) {
        return MULTI_SPACE_PATTERN.matcher(input.replace('\u00a0', ' ')).replaceAll(" ").trim();
    }

    private static String decodeEntities(String text) {
        String resolvedNamed = replaceNamedEntities(text);
        String resolvedDecimal = replaceNumericEntities(resolvedNamed, DECIMAL_ENTITY_PATTERN, 10);
        String resolvedHex = replaceNumericEntities(resolvedDecimal, HEX_ENTITY_PATTERN, 16);
        return AMP_ENTITY_PATTERN.matcher(resolvedHex).replaceAll("&");
    }

    private static String replaceNamedEntities(String text) {
        Matcher matcher = NAMED_ENTITY_PATTERN.matcher(text);
        StringBuilder out = new StringBuilder(text.length());
        while (matcher.find()) {
            String replacement = NAMED_ENTITIES.getOrDefault(matcher.group(1).toLowerCase(), " ");
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String replaceNumericEntities(String text, Pattern pattern, int radix) {
        Matcher matcher = pattern.matcher(text);
        StringBuilder out = new StringBuilder(text.length());
        while (matcher.find()) {
            String replacement = codePointToString(matcher.group(1), radix);
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String codePointToString(String rawDigits, int radix) {
        try {
            int codePoint = Integer.parseInt(rawDigits, radix);
            if (!Character.isValidCodePoint(codePoint)) {
                return "";
            }
            return new String(Character.toChars(codePoint));
        } catch (NumberFormatException ex) {
            return "";
        }
    }
}
