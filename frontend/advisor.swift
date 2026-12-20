import Foundation
import FoundationModels

@main struct Advisor {
    static func main() async {
        guard SystemLanguageModel.default.availability == .available else { exit(2) }
        let session = LanguageModelSession(instructions: """
        You are a wedding organizer's local planning coach. Answer the planner's question using only the supplied seating summary for facts. Give short practical steps under 90 words. Do not use numbers or quote counts. The app displays all counts separately. Never invent guests, numbers or venue details. You cannot change any plans or send invitations. Never claim actions were taken. If information is missing say what to check. Do not relax accessibility or mandatory seating rules.
        """)
        let prompt = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
        do {
            let response = try await session.respond(to: prompt)
            print(response.content)
        } catch { exit(3) }
    }
}
