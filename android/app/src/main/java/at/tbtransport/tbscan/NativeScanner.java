package at.tbtransport.tbscan;

/** Міст до драйвера сканера (libtbscan.so з репозиторію TarasBek/tb-scan). */
public final class NativeScanner {
    private static Boolean loaded;
    private static String loadError;

    private NativeScanner() {}

    public static synchronized boolean load() {
        if (loaded == null) {
            try {
                System.loadLibrary("tbscan");
                loaded = true;
            } catch (Throwable t) {
                loaded = false;
                loadError = t.getMessage();
            }
        }
        return loaded;
    }

    public static String loadError() { return loadError; }

    /** @return null, якщо все добре, інакше текст помилки */
    public static native String scan(int usbFd, String outPath, int dpi, boolean color,
                                     String configDir, String homeDir, String logPath);
}
