import Foundation
import Combine

class BibleVerseManager: ObservableObject {
    @Published var currentVerse: BibleVerse
    @Published var currentIndex: Int

    init() {
        let dayIndex = BibleVerseManager.dailyIndex()
        self.currentIndex = dayIndex
        self.currentVerse = BibleVerses.all[dayIndex]
    }

    func nextVerse() {
        currentIndex = (currentIndex + 1) % BibleVerses.all.count
        currentVerse = BibleVerses.all[currentIndex]
    }

    func previousVerse() {
        currentIndex = (currentIndex - 1 + BibleVerses.all.count) % BibleVerses.all.count
        currentVerse = BibleVerses.all[currentIndex]
    }

    func setDailyVerse() {
        currentIndex = BibleVerseManager.dailyIndex()
        currentVerse = BibleVerses.all[currentIndex]
    }

    static func dailyIndex() -> Int {
        let dayOfYear = Calendar.current.ordinality(of: .day, in: .year, for: Date()) ?? 1
        return (dayOfYear - 1) % BibleVerses.all.count
    }

    static func verseForDayOffset(_ offset: Int) -> BibleVerse {
        guard let futureDate = Calendar.current.date(byAdding: .day, value: offset, to: Date()) else {
            return BibleVerses.all[0]
        }
        let day = Calendar.current.ordinality(of: .day, in: .year, for: futureDate) ?? 1
        let index = (day - 1) % BibleVerses.all.count
        return BibleVerses.all[index]
    }
}
