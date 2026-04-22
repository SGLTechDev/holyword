import Cocoa
import UserNotifications

class AppDelegate: NSObject, NSApplicationDelegate, UNUserNotificationCenterDelegate {
    var statusBarController: StatusBarController?

    func applicationDidFinishLaunching(_ notification: Notification) {
        statusBarController = StatusBarController()

        UNUserNotificationCenter.current().delegate = self
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            DispatchQueue.main.async {
                self.scheduleVerseNotifications()
            }
        }
    }

    // Schedule the next 60 days of verse notifications at 8 AM daily
    private func scheduleVerseNotifications() {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()

        let calendar = Calendar.current

        for dayOffset in 0..<60 {
            guard let futureDate = calendar.date(byAdding: .day, value: dayOffset, to: Date()) else { continue }

            // Skip if the 8 AM window for today has already passed
            if dayOffset == 0 {
                var components = calendar.dateComponents([.year, .month, .day], from: futureDate)
                components.hour = 8
                components.minute = 0
                if let fireDate = calendar.date(from: components), fireDate < Date() { continue }
            }

            let verse = BibleVerseManager.verseForDayOffset(dayOffset)
            let content = UNMutableNotificationContent()
            content.title = "Verse of the Day"
            content.subtitle = verse.reference
            content.body = verse.text
            content.sound = .default

            var dateComponents = calendar.dateComponents([.year, .month, .day], from: futureDate)
            dateComponents.hour = 8
            dateComponents.minute = 0

            let trigger = UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: false)
            let request = UNNotificationRequest(
                identifier: "verse-day-\(dayOffset)",
                content: content,
                trigger: trigger
            )
            center.add(request)
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }
}
