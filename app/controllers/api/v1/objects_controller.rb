# frozen_string_literal: true

require 'related'

# Base class for the API level
module Api
  # Base class for the V1 level
  module V1
    # Base class for the V1 of the objects controller
    class ObjectsController < ActionController::Base
      layout false

      load_and_authorize_resource

      include Related

      # Log user on commit
      before_action :set_paper_trail_whodunnit
      before_action :set_current_user, only: %i[show index examine]

      # Prevent CSRF attacks by raising an exception.
      # For APIs, you may want to use :null_session instead.
      protect_from_forgery with: :exception

      rescue_from CanCan::AccessDenied do
        render status: :unauthorized, json: { error: 'Access denied' }
      end

      def get
        ids = params.require(:ids).map { |id| id.permit(:_type_, :id).to_hash.transform_keys(&:to_sym) }
        objects = related(ids)
        render json: { objects: }
      end
    end
  end
end
