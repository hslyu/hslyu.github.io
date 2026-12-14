require "webrick"

class PortfolioMediaFileHandler < WEBrick::HTTPServlet::DefaultFileHandler
  def not_modified?(request, response, modified_at, etag)
    # WEBrick treats If-Range as a cache validator and can return 304 with no video data.
    if_range = request.header.delete("if-range")
    if request["range"] && if_range && !range_matches?(if_range.first, modified_at, etag)
      request.header.delete("range")
    end

    super
  end

  private

  def range_matches?(validator, modified_at, etag)
    return true if validator == etag

    Time.httpdate(validator).to_i == modified_at.to_i
  rescue ArgumentError
    false
  end
end

WEBrick::HTTPServlet::FileHandler.add_handler("mp4", PortfolioMediaFileHandler)
